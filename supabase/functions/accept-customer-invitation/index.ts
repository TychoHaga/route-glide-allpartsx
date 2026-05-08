import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Strong password validation schema
const passwordSchema = z.string()
  .min(8, "Wachtwoord moet minimaal 8 karakters zijn")
  .max(128, "Wachtwoord mag maximaal 128 karakters zijn")
  .regex(/[A-Z]/, "Wachtwoord moet minimaal één hoofdletter bevatten")
  .regex(/[a-z]/, "Wachtwoord moet minimaal één kleine letter bevatten")
  .regex(/[0-9]/, "Wachtwoord moet minimaal één cijfer bevatten");

const requestSchema = z.object({
  token: z.string().uuid("Ongeldig token formaat"),
  password: passwordSchema
});

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse and validate request body
    const body = await req.json();
    const validationResult = requestSchema.safeParse(body);
    
    if (!validationResult.success) {
      const firstError = validationResult.error.errors[0];
      return new Response(
        JSON.stringify({ error: firstError.message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { token, password } = validationResult.data;

    // Create Supabase admin client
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

    // Rate limiting: 5 attempts per 15 minutes per token
    const { data: rateLimitOk } = await supabaseAdmin.rpc('check_rate_limit', {
      p_identifier: token,
      p_action: 'accept_customer_invitation',
      p_max_requests: 5,
      p_window_minutes: 15
    });

    if (!rateLimitOk) {
      return new Response(
        JSON.stringify({ error: 'Te veel pogingen. Probeer het over 15 minuten opnieuw.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Validating invitation token');

    // Get and validate invitation
    const { data: invitation, error: invitationError } = await supabaseAdmin
      .from('customer_invitations')
      .select('*, customers(name)')
      .eq('token', token)
      .single();

    if (invitationError || !invitation) {
      console.error('Invitation not found:', invitationError);
      return new Response(
        JSON.stringify({ error: 'Ongeldige uitnodiging' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check invitation status
    if (invitation.status !== 'pending') {
      console.log('Invitation already used:', invitation.status);
      return new Response(
        JSON.stringify({ error: 'Deze uitnodiging is al gebruikt' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check expiration
    if (new Date(invitation.expires_at) < new Date()) {
      console.log('Invitation expired:', invitation.expires_at);
      return new Response(
        JSON.stringify({ error: 'Deze uitnodiging is verlopen' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Creating auth user for invitation');

    // Create auth user with proper metadata for trigger
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: invitation.email,
      password: password,
      email_confirm: true,
      user_metadata: {
        name: invitation.email.split('@')[0],
        role: 'customer',
        company_id: invitation.company_id
      }
    });

    if (authError) {
      console.error('Error creating auth user:', authError);
      if (authError.message.includes('already been registered')) {
        return new Response(
          JSON.stringify({ error: 'Dit email adres is al in gebruik' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      throw authError;
    }

    const userId = authData.user.id;
    console.log('Auth user created:', userId);

    // Create customer_users record
    const { error: customerUserError } = await supabaseAdmin
      .from('customer_users')
      .insert({
        customer_id: invitation.customer_id,
        company_id: invitation.company_id,
        email: invitation.email,
        user_id: userId,
        invited_by: invitation.invited_by,
        invited_at: invitation.created_at,
        accepted_at: new Date().toISOString(),
        is_active: true
      });

    if (customerUserError) {
      console.error('Error updating customer_users:', customerUserError);
      // Rollback: delete auth user
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw customerUserError;
    }

    console.log('Customer user updated');

    // Update invitation status
    const { error: updateError } = await supabaseAdmin
      .from('customer_invitations')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString()
      })
      .eq('id', invitation.id);

    if (updateError) {
      console.error('Error updating invitation status:', updateError);
    }

    console.log('Invitation accepted successfully');

    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Account succesvol aangemaakt',
        user: {
          id: userId,
          email: invitation.email
        }
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error in accept-customer-invitation:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Er is een fout opgetreden bij het accepteren van de uitnodiging'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
