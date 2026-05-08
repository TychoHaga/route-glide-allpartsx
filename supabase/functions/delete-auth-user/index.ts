import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get client IP for rate limiting
    const clientIP = req.headers.get('cf-connecting-ip') || 
                    req.headers.get('x-forwarded-for') || 
                    req.headers.get('x-real-ip') || 
                    'unknown';

    // Create admin client with service role key
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Check rate limit (max 10 user deletions per hour per IP)
    try {
      const { data: rateLimitCheck, error: rateLimitError } = await supabaseAdmin
        .rpc('check_rate_limit', {
          p_identifier: clientIP,
          p_action: 'delete_user',
          p_max_requests: 10,
          p_window_minutes: 60
        });

      if (rateLimitError) {
        console.warn('Rate limit check failed, proceeding anyway:', rateLimitError?.message);
      } else if (rateLimitCheck === false) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Too many deletion attempts.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } catch (e) {
      console.warn('Rate limit check exception, proceeding:', e);
    }

    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authorization required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get the user from the JWT token
    const jwt = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(jwt);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid authentication' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Enhanced permission check using user_roles table
    const { data: requestingUserRoles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const isSuperAdmin = requestingUserRoles?.some(r => r.role === 'super_admin');
    const isAdmin = requestingUserRoles?.some(r => r.role === 'admin');

    if (!isSuperAdmin && !isAdmin) {
      // Also check profiles for backwards compatibility
      const { data: profile } = await supabaseAdmin
        .from('profiles')
        .select('role, approved')
        .eq('id', user.id)
        .single();

      if (!profile || !['super_admin', 'admin'].includes(profile.role) || !profile.approved) {
        // Log unauthorized access attempt
        await supabaseAdmin.rpc('log_audit_event', {
          p_action: 'unauthorized_user_delete_attempt',
          p_table_name: 'auth.users',
          p_new_values: { attempted_by: user.id, ip: clientIP }
        });
        
        return new Response(JSON.stringify({ error: 'Admin access required' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    // Parse request body with validation
    const body = await req.json();
    const { email } = body;
    
    if (!email || typeof email !== 'string') {
      return new Response(JSON.stringify({ error: 'Valid email is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Basic email format validation (prevent enumeration attacks)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return new Response(JSON.stringify({ error: 'Invalid email format' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Find user by email in auth.users
    const { data: listResponse, error: listError } = await supabaseAdmin.auth.admin.listUsers();
    
    if (listError) {
      console.error('Failed to list users:', listError);
      return new Response(JSON.stringify({ error: 'Failed to list users' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const targetUser = listResponse.users?.find(u => u.email === email);

    if (!targetUser) {
      // Don't reveal whether user exists (prevent enumeration)
      return new Response(JSON.stringify({ message: 'If the user exists, deletion has been processed' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Additional authorization: admins can only delete users from their company
    // and cannot delete super_admins
    if (!isSuperAdmin) {
      // Get requesting user's company
      const { data: requestingProfile } = await supabaseAdmin
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      // Check target user's roles and company
      const { data: targetUserRoles } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', targetUser.id);

      const targetIsSuperAdmin = targetUserRoles?.some(r => r.role === 'super_admin');

      // Admins cannot delete super_admins
      if (targetIsSuperAdmin) {
        await supabaseAdmin.rpc('log_audit_event', {
          p_action: 'unauthorized_super_admin_delete_attempt',
          p_table_name: 'auth.users',
          p_record_id: targetUser.id,
          p_new_values: { attempted_by: user.id, target_email: email }
        });
        
        return new Response(JSON.stringify({ error: 'Cannot delete super admin users' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Check if target is from same company
      const { data: targetProfile } = await supabaseAdmin
        .from('profiles')
        .select('company_id')
        .eq('id', targetUser.id)
        .single();

      if (!targetProfile || !requestingProfile || targetProfile.company_id !== requestingProfile.company_id) {
        await supabaseAdmin.rpc('log_audit_event', {
          p_action: 'unauthorized_cross_company_delete_attempt',
          p_table_name: 'auth.users',
          p_record_id: targetUser.id,
          p_new_values: { attempted_by: user.id, target_email: email }
        });
        
        return new Response(JSON.stringify({ error: 'Can only delete users from your own company' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    // Log the deletion attempt
    await supabaseAdmin.rpc('log_audit_event', {
      p_action: 'user_deletion_initiated',
      p_table_name: 'auth.users',
      p_record_id: targetUser.id,
      p_new_values: { deleted_by: user.id, target_email: email, ip: clientIP }
    });

    // Delete user from auth.users (cascade will handle profiles)
    const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(targetUser.id);

    if (deleteError) {
      console.error('Failed to delete user:', deleteError);
      await supabaseAdmin.rpc('log_audit_event', {
        p_action: 'user_deletion_failed',
        p_table_name: 'auth.users',
        p_record_id: targetUser.id,
        p_new_values: { attempted_by: user.id, error: deleteError.message }
      });
      
      return new Response(JSON.stringify({ error: 'Failed to delete user' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Log successful deletion
    await supabaseAdmin.rpc('log_audit_event', {
      p_action: 'user_deleted',
      p_table_name: 'auth.users',
      p_record_id: targetUser.id,
      p_new_values: { deleted_by: user.id, target_email: email }
    });

    return new Response(JSON.stringify({ 
      message: 'User deleted successfully',
      email: email 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('❌ Function error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
};

serve(handler);