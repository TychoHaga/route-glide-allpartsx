import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Validation schemas
const roleEnum = z.enum(['super_admin', 'admin', 'balie', 'driver']);
const actionEnum = z.enum(['assign', 'remove', 'change']);

const requestSchema = z.object({
  action: actionEnum,
  userId: z.string().uuid("Ongeldig gebruikers ID formaat"),
  role: roleEnum,
  companyId: z.string().uuid("Ongeldig bedrijfs ID formaat").optional()
});

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Initialize Supabase client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Verify JWT and get requesting user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Autorisatie header ontbreekt' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Ongeldige authenticatie token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if requesting user is super_admin or admin
    const { data: requestingUserRoles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const isSuperAdmin = requestingUserRoles?.some(r => r.role === 'super_admin');
    const isAdmin = requestingUserRoles?.some(r => r.role === 'admin');
    
    if (!isSuperAdmin && !isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Alleen admins en super admins kunnen rollen beheren' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse body early for admin privilege checks
    const body = await req.json();
    if (!isSuperAdmin && body.role === 'super_admin') {
      return new Response(
        JSON.stringify({ error: 'Alleen super admins kunnen de super_admin rol toewijzen' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Regular admins cannot modify super_admin users
    if (!isSuperAdmin) {
      const { data: targetRoles } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', body.userId);
      
      if (targetRoles?.some(r => r.role === 'super_admin')) {
        return new Response(
          JSON.stringify({ error: 'Alleen super admins kunnen super admin gebruikers wijzigen' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Rate limiting: 30 role changes per hour per super admin
    const { data: rateLimitOk } = await supabaseAdmin.rpc('check_rate_limit', {
      p_identifier: user.id,
      p_action: 'manage_user_roles',
      p_max_requests: 30,
      p_window_minutes: 60
    });

    if (!rateLimitOk) {
      return new Response(
        JSON.stringify({ error: 'Te veel aanpassingen. Probeer het over een uur opnieuw.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate request body
    const validationResult = requestSchema.safeParse(body);
    
    if (!validationResult.success) {
      const firstError = validationResult.error.errors[0];
      return new Response(
        JSON.stringify({ error: firstError.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { action, userId, role, companyId } = validationResult.data;

    console.log(`Role management action: ${action} for user ${userId} with role ${role}`);

    // Verify target user exists
    const { data: targetUser, error: targetUserError } = await supabaseAdmin
      .from('profiles')
      .select('id, company_id')
      .eq('id', userId)
      .single();

    if (targetUserError || !targetUser) {
      return new Response(
        JSON.stringify({ error: 'Gebruiker niet gevonden' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    // Determine the company_id to use: from request, or from target user's profile
    const effectiveCompanyId = companyId || targetUser.company_id;

    let result;

    // Handle different actions
    switch (action) {
      case 'assign':
        const { error: assignError } = await supabaseAdmin
          .from('user_roles')
          .insert({
            user_id: userId,
            role: role,
            company_id: effectiveCompanyId
          });

        if (assignError) {
          if (assignError.code === '23505') {
            return new Response(
              JSON.stringify({ error: 'Gebruiker heeft deze rol al' }),
              { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          throw assignError;
        }

        result = { success: true, action: 'assigned', role };
        
        await supabaseAdmin.rpc('log_audit_event', {
          p_action: 'role_assigned',
          p_table_name: 'user_roles',
          p_record_id: userId,
          p_new_values: { role, assigned_by: user.id, company_id: companyId }
        });
        break;

      case 'remove':
        const { error: removeError } = await supabaseAdmin
          .from('user_roles')
          .delete()
          .eq('user_id', userId)
          .eq('role', role);

        if (removeError) throw removeError;

        result = { success: true, action: 'removed', role };
        
        await supabaseAdmin.rpc('log_audit_event', {
          p_action: 'role_removed',
          p_table_name: 'user_roles',
          p_record_id: userId,
          p_old_values: { role, removed_by: user.id }
        });
        break;

      case 'change':
        const { data: currentRoles } = await supabaseAdmin
          .from('user_roles')
          .select('role')
          .eq('user_id', userId);

        if (!currentRoles || currentRoles.length === 0) {
          return new Response(
            JSON.stringify({ error: 'Gebruiker heeft geen rollen om te wijzigen' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Remove all current roles
        await supabaseAdmin
          .from('user_roles')
          .delete()
          .eq('user_id', userId);

        // Assign new role
        await supabaseAdmin
          .from('user_roles')
          .insert({
            user_id: userId,
            role: role,
            company_id: effectiveCompanyId
          });

        result = { success: true, action: 'changed', old_roles: currentRoles.map(r => r.role), new_role: role };
        
        await supabaseAdmin.rpc('log_audit_event', {
          p_action: 'role_changed',
          p_table_name: 'user_roles',
          p_record_id: userId,
          p_old_values: { roles: currentRoles.map(r => r.role) },
          p_new_values: { role, changed_by: user.id, company_id: companyId }
        });
        break;
    }

    console.log('Role management completed:', result);

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in manage-user-roles function:', error);
    return new Response(
      JSON.stringify({ error: 'Er is een fout opgetreden' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
