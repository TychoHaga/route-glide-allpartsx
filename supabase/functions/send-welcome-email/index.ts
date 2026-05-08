import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  email: string;
  name: string;
  invitationLink: string;
  role: string;
  companyName?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('🚀 send-welcome-email v5 - secured with admin verification');
    
    // Verify JWT token
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('❌ No authorization header');
      return new Response(
        JSON.stringify({ error: 'Unauthorized: No authorization header' }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Initialize Supabase client to verify token
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const { createClient } = await import("npm:@supabase/supabase-js@2");
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      console.error('❌ Invalid token:', authError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Invalid token' }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log('✅ Authenticated user:', user.id);

    // Check if user is admin or super_admin
    const { data: userRoles, error: roleError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .in('role', ['admin', 'super_admin']);

    if (roleError || !userRoles || userRoles.length === 0) {
      console.error('❌ User is not admin:', user.id);
      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log('✅ Admin verified:', userRoles[0].role);
    
    const { email, name, invitationLink, role, companyName }: WelcomeEmailRequest = await req.json();
    console.log('📧 Sending welcome email to:', email);
    
    // Validate FROM_EMAIL
    const fromEmailEnv = Deno.env.get("FROM_EMAIL");
    if (!fromEmailEnv || !fromEmailEnv.includes('@') || fromEmailEnv.match(/^[0-9a-f-]{36}$/i)) {
      console.error('❌ FROM_EMAIL is not configured or invalid:', fromEmailEnv);
      return new Response(
        JSON.stringify({ 
          error: 'Email configuration error: FROM_EMAIL not set or invalid. Please verify your domain at resend.com/domains and set FROM_EMAIL secret.' 
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const roleName = role === 'admin' ? 'Beheerder' : role === 'super_admin' ? 'Super Admin' : 'Chauffeur';
    
    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9fafb; padding: 30px; border: 1px solid #e5e7eb; }
            .credentials { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
            .credential-item { margin: 10px 0; }
            .credential-label { font-weight: bold; color: #667eea; }
            .credential-value { background: #f3f4f6; padding: 8px 12px; border-radius: 4px; font-family: monospace; display: inline-block; margin-left: 10px; }
            .button { display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
            .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 14px; }
            .warning { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🎉 Welkom bij AllParts Route!</h1>
            </div>
            <div class="content">
              <p>Hallo ${name},</p>
              
              <p>Welkom bij AllParts Route! Je account is klaar om gebruikt te worden. Klik op de knop hieronder om je wachtwoord in te stellen en direct te beginnen.</p>
              
              <div class="credentials">
                <div class="credential-item">
                  <span class="credential-label">📧 Email:</span>
                  <span class="credential-value">${email}</span>
                </div>
                <div class="credential-item">
                  <span class="credential-label">👤 Rol:</span>
                  <span class="credential-value">${roleName}</span>
                </div>
                ${companyName ? `
                <div class="credential-item">
                  <span class="credential-label">🏢 Bedrijf:</span>
                  <span class="credential-value">${companyName}</span>
                </div>
                ` : ''}
              </div>

              <div style="text-align: center; margin: 30px 0;">
                <a href="${invitationLink}" class="button">
                  🔐 Stel je wachtwoord in
                </a>
              </div>

              <div class="warning">
                <strong>⚠️ Belangrijk:</strong> Deze link is 24 uur geldig. Als de link niet werkt, vraag dan een nieuwe uitnodigingslink aan bij je beheerder.
              </div>

              <p style="margin-top: 30px; font-size: 12px; color: #6b7280;">
                Heb je deze e-mail niet verwacht? Neem dan contact op met je beheerder of negeer dit bericht.
              </p>
            </div>
            <div class="footer">
              <p>Deze email is automatisch gegenereerd. Bewaar je inloggegevens veilig.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const fromEmail = fromEmailEnv;
    console.log('📤 Sending from:', fromEmail);

    const emailResponse = await resend.emails.send({
      from: fromEmail,
      to: [email],
      subject: "🎉 Welkom bij AllParts Route - Stel je wachtwoord in",
      html,
    });

    if (emailResponse.error) {
      console.error("❌ Resend error:", emailResponse.error);
      throw new Error(`Failed to send email: ${emailResponse.error.message}`);
    }

    console.log("✅ Welcome email sent successfully:", emailResponse.data);

    return new Response(JSON.stringify(emailResponse), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("❌ Error sending welcome email:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
