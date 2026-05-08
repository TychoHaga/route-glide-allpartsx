import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// Validation schema
const createUserSchema = z.object({
  email: z.string().trim().email("Invalid email format").max(255, "Email too long"),
  name: z.string().trim().min(1, "Name is required").max(200, "Name too long"),
  role: z.enum(['super_admin', 'admin', 'balie', 'driver'], { errorMap: () => ({ message: "Invalid role" }) }).optional(),
  company_id: z.string().uuid("Invalid company ID format").optional(),
});

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('🔥 Create user function called');
    
    // Validate environment variables
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !serviceRoleKey) {
      console.error('❌ Missing environment variables');
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }
    
    // Create admin client with service role key
    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // === AUTHORIZATION: Verify caller is admin or super_admin ===
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Autorisatie header ontbreekt' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user: callingUser }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !callingUser) {
      return new Response(
        JSON.stringify({ error: 'Ongeldige authenticatie token' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    // Check if calling user has admin or super_admin role
    const { data: callerRoles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', callingUser.id);

    const isCallerAdmin = callerRoles?.some(r => ['admin', 'super_admin'].includes(r.role));
    if (!isCallerAdmin) {
      console.log('❌ Unauthorized: user', callingUser.id, 'is not admin');
      return new Response(
        JSON.stringify({ error: 'Alleen admins kunnen gebruikers aanmaken' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      )
    }

    // Prevent non-super_admin from creating super_admin users (checked after body parse below)
    const callerIsSuperAdmin = callerRoles?.some(r => r.role === 'super_admin');
    console.log('✅ Caller authorized:', callingUser.id, 'isSuperAdmin:', callerIsSuperAdmin);

    // Rate limiting: max 10 user creations per hour per user
    const { data: rateLimitOk } = await supabaseAdmin.rpc('check_rate_limit', {
      p_identifier: callingUser.id,
      p_action: 'create_user',
      p_max_requests: 10,
      p_window_minutes: 60
    });

    if (!rateLimitOk) {
      return new Response(
        JSON.stringify({ error: 'Te veel verzoeken. Probeer het later opnieuw.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
      );
    }

    // Parse request body
    let requestBody;
    try {
      requestBody = await req.json();
      console.log('📥 Request body parsed:', { 
        hasEmail: !!requestBody?.email, 
        hasPassword: !!requestBody?.password, 
        hasName: !!requestBody?.name,
        hasRole: !!requestBody?.role,
        hasCompanyId: !!requestBody?.company_id
      });
    } catch (parseError) {
      console.error('❌ JSON parse error:', parseError.message);
      return new Response(
        JSON.stringify({ error: 'Invalid JSON in request body', details: parseError.message }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    // Validate input with Zod
    const validationResult = createUserSchema.safeParse(requestBody);
    
    if (!validationResult.success) {
      const errorMessage = validationResult.error.errors[0].message;
      console.log('❌ Validation error:', errorMessage);
      return new Response(
        JSON.stringify({ error: errorMessage }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    const { email, name, role, company_id } = validationResult.data;

    // Prevent regular admins from creating super_admin users
    if (role === 'super_admin' && !callerIsSuperAdmin) {
      return new Response(
        JSON.stringify({ error: 'Alleen super admins kunnen super admin accounts aanmaken' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      )
    }

    console.log('📝 Request data:', { email, name, role, company_id });

    console.log('📧 Inviting user via Supabase Auth...');

    // Invite the user - Supabase will handle email sending
    const { data: authData, error: userCreationError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      email,
      {
        data: {
          name,
          role: role || 'driver',
          company_id
        },
        redirectTo: 'https://allpartsroute.com/reset-password'
      }
    )

    if (userCreationError) {
      console.error('❌ User invitation error:', userCreationError);
      
      // Handle specific error cases
      if (userCreationError.message?.includes('already registered')) {
        return new Response(
          JSON.stringify({ error: 'Dit email adres is al geregistreerd' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
        )
      }
      
      return new Response(
        JSON.stringify({ error: `Fout bij uitnodigen gebruiker: ${userCreationError.message}` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    if (!authData.user) {
      console.error('❌ No user data returned');
      return new Response(
        JSON.stringify({ error: 'User invitation failed - no user data returned' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }

    console.log('✅ User invited successfully:', authData.user.id);

    // Wait a moment for the trigger to process
    await new Promise(resolve => setTimeout(resolve, 500));

    // Update the profile to set approved = true and add company_id
    console.log('🔄 Updating profile for approval...');
    const { error: profileUpdateError } = await supabaseAdmin
      .from('profiles')
      .update({
        approved: true,
        approved_at: new Date().toISOString(),
        company_id: company_id || null
      })
      .eq('id', authData.user.id);

    if (profileUpdateError) {
      console.error('❌ Profile update error:', profileUpdateError);
      
      // If profile update fails, try to delete the auth user
      try {
        await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
        console.log('🧹 Cleaned up auth user after profile update failure');
      } catch (cleanupError) {
        console.error('❌ Failed to cleanup auth user:', cleanupError);
      }
      
      return new Response(
        JSON.stringify({ error: `Fout bij goedkeuren gebruiker: ${profileUpdateError.message}` }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }

    console.log('✅ Profile updated successfully');

    // Ensure role is set in user_roles table (in case trigger failed)
    console.log('🔄 Ensuring role is set in user_roles...');
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .upsert({
        user_id: authData.user.id,
        role: role || 'driver',
        company_id: company_id || null,
        assigned_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,role'
      });

    if (roleError) {
      console.error('⚠️ Role assignment warning:', roleError);
      // Don't fail the whole operation for this
    } else {
    console.log('✅ Role assigned successfully');
    }

    console.log('📧 Invitation email will be sent by Supabase Auth automatically');

    // Fetch the updated profile and roles to return
    const { data: finalProfile, error: fetchError } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    const { data: userRoles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', authData.user.id);

    if (fetchError) {
      console.error('❌ Error fetching final profile:', fetchError);
    }

    // Determine primary role (highest privilege)
    const roles = userRoles?.map(r => r.role) || [role || 'driver'];
    const rolePriority = { 'super_admin': 1, 'admin': 2, 'driver': 3 };
    const primaryRole = roles.sort((a, b) => 
      (rolePriority[a as keyof typeof rolePriority] || 999) - (rolePriority[b as keyof typeof rolePriority] || 999)
    )[0];

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Gebruiker succesvol uitgenodigd - uitnodigingsmail verstuurd door Supabase',
        user: {
          id: authData.user.id,
          email: authData.user.email,
          name: finalProfile?.name || name,
          role: primaryRole, // primary role for backwards compatibility
          roles: roles,
          primary_role: primaryRole,
          company_id: finalProfile?.company_id || company_id,
          approved: true
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error) {
    console.error('❌ Error in create-user function:', error);
    
    const errorMessage = error.message || 'Er is een onbekende fout opgetreden'
    
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        success: false
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    )
  }
})