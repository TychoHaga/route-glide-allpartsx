import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from "npm:resend@2.0.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Validation schema
const requestSchema = z.object({
  customer_id: z.string().uuid("Ongeldig klant ID formaat"),
  email: z.string().email("Ongeldig email formaat").max(255, "Email te lang")
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Get auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Autorisatie header ontbreekt' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user is authenticated
    const authToken = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(authToken);
    
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Ongeautoriseerd' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin or super admin
    const { data: userRoles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);
    
    const isAdmin = userRoles?.some(r => r.role === 'admin' || r.role === 'super_admin');
    if (!isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Alleen admins kunnen klanten uitnodigen' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Rate limiting: 10 invitations per hour per user
    const { data: rateLimitOk } = await supabaseClient.rpc('check_rate_limit', {
      p_identifier: user.id,
      p_action: 'create_customer_invitation',
      p_max_requests: 10,
      p_window_minutes: 60
    });

    if (!rateLimitOk) {
      return new Response(
        JSON.stringify({ error: 'Te veel uitnodigingen verstuurd. Probeer het later opnieuw.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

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

    const { customer_id, email } = validationResult.data;

    // Get customer and company info
    const { data: customer, error: customerError } = await supabaseClient
      .from('customers')
      .select('id, company_id, name')
      .eq('id', customer_id)
      .single();

    if (customerError || !customer) {
      return new Response(
        JSON.stringify({ error: 'Klant niet gevonden' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if invitation already exists
    const { data: existingInvitation } = await supabaseClient
      .from('customer_invitations')
      .select('id, status')
      .eq('customer_id', customer_id)
      .eq('email', email)
      .maybeSingle();

    if (existingInvitation) {
      if (existingInvitation.status === 'pending') {
        return new Response(
          JSON.stringify({ error: 'Er is al een actieve uitnodiging voor deze klant en email' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (existingInvitation.status === 'accepted') {
        return new Response(
          JSON.stringify({ error: 'Deze klant heeft de uitnodiging al geaccepteerd' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Generate secure token
    const invitationToken = crypto.randomUUID();
    
    // Set expiration to 7 days from now
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // Create invitation
    const { data: invitation, error: invitationError } = await supabaseClient
      .from('customer_invitations')
      .insert({
        customer_id,
        company_id: customer.company_id,
        email,
        token: invitationToken,
        invited_by: user.id,
        expires_at: expiresAt.toISOString(),
        status: 'pending'
      })
      .select()
      .single();

    if (invitationError) {
      console.error('Error creating invitation:', invitationError);
      return new Response(
        JSON.stringify({ error: 'Fout bij aanmaken uitnodiging' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send invitation email
    const origin = req.headers.get('origin') || 'https://allpartsroute.com';
    const invitationUrl = `${origin}/customer-invitation/${invitationToken}`;
    const resend = new Resend(Deno.env.get('RESEND_API_KEY'));
    const fromEmail = Deno.env.get('FROM_EMAIL');

    if (!fromEmail) {
      console.error('FROM_EMAIL not configured');
    } else {
      try {
        const emailResponse = await resend.emails.send({
          from: fromEmail,
          to: [email],
          subject: 'Uitnodiging voor AllParts Route - Volg uw leveringen',
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <meta charset="utf-8">
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; }
                  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; }
                  .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
                  .button { display: inline-block; background: #667eea; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
                  .features { background: white; padding: 20px; border-radius: 6px; margin: 20px 0; }
                  .feature { padding: 10px 0; }
                  .footer { text-align: center; color: #6b7280; font-size: 12px; margin-top: 20px; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header">
                    <h1 style="margin: 0;">Welkom bij AllParts Route</h1>
                    <p style="margin: 10px 0 0 0; opacity: 0.9;">Volg uw leveringen realtime</p>
                  </div>
                  <div class="content">
                    <p>Beste klant van <strong>${customer.name}</strong>,</p>
                    
                    <p>U bent uitgenodigd om toegang te krijgen tot ons klantportaal.</p>
                    
                    <div class="features">
                      <h3 style="margin-top: 0;">Met uw klantportaal kunt u:</h3>
                      <div class="feature">📍 <strong>Live tracking</strong> - Zie waar uw chauffeur zich bevindt</div>
                      <div class="feature">⏱️ <strong>Geschatte aankomsttijd</strong> - Weet wanneer u uw levering kunt verwachten</div>
                      <div class="feature">🚚 <strong>Resterende stops</strong> - Zie hoeveel stops er nog zijn</div>
                    </div>
                    
                    <div style="text-align: center;">
                      <a href="${invitationUrl}" class="button">Accepteer Uitnodiging</a>
                    </div>
                    
                    <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                      <strong>Let op:</strong> Deze uitnodiging is geldig tot ${expiresAt.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}.
                    </p>
                  </div>
                  <div class="footer">
                    <p>Deze email is verzonden door AllParts Route</p>
                  </div>
                </div>
              </body>
            </html>
          `,
        });

        if (emailResponse.error) {
          console.error('Error sending email:', emailResponse.error);
        } else {
          console.log('Invitation email sent successfully');
        }
      } catch (emailError) {
        console.error('Email sending failed:', emailError);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        invitation,
        invitation_url: invitationUrl,
        message: 'Uitnodiging succesvol aangemaakt'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    );
  } catch (error) {
    console.error('Error in create-customer-invitation:', error);
    return new Response(
      JSON.stringify({ error: 'Er is een fout opgetreden' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      },
    );
  }
});
