import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { Resend } from "npm:resend@2.0.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// Validation schema
const passwordResetSchema = z.object({
  email: z.string().trim().email("Ongeldig email adres").max(255, "Email te lang"),
});

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface PasswordResetRequest {
  email: string;
}

const DEFAULT_APP_URL = "https://route-glide-allparts.lovable.app";

const toOrigin = (value: string | null | undefined): string | null => {
  if (!value) return null;

  try {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
};

const getAppBaseUrl = (): string => {
  return (
    toOrigin(Deno.env.get("APP_URL")) ??
    toOrigin(Deno.env.get("SITE_URL")) ??
    DEFAULT_APP_URL
  );
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const requestBody = await req.json();

    // Validate input with Zod
    const validationResult = passwordResetSchema.safeParse(requestBody);
    
    if (!validationResult.success) {
      const errorMessage = validationResult.error.errors[0].message;
      return new Response(
        JSON.stringify({ error: errorMessage }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    const { email } = validationResult.data;
    const appBaseUrl = getAppBaseUrl();

    console.log('Using configured password reset app base URL:', appBaseUrl);

    // Initialize Supabase Admin client
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Rate limiting check
    const { data: rateLimitCheck, error: rateLimitError } = await supabaseAdmin
      .rpc('check_rate_limit', {
        p_identifier: email,
        p_action: 'password_reset_email',
        p_max_requests: 3,
        p_window_minutes: 15
      });

    if (rateLimitError) {
      console.error('Rate limit check error:', rateLimitError);
    }

    if (!rateLimitCheck) {
      console.log('Rate limit exceeded for:', email);
      return new Response(
        JSON.stringify({ error: "rate_limit_exceeded" }),
        {
          status: 429,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    // Generate a reset token, but send users to the app first instead of the one-time /verify URL.
    // This prevents mail scanners and link preview bots from consuming the token before the user clicks.
    const { data: resetData, error: resetError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: {
        redirectTo: `${appBaseUrl}/reset-password`,
      }
    });

    if (resetError) {
      console.error('Error generating reset link:', resetError);
      // Don't reveal if user exists - return success anyway for security
      return new Response(
        JSON.stringify({ success: true }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    if (!resetData) {
      console.error('No reset data returned');
      return new Response(
        JSON.stringify({ success: true }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    const hashedToken = resetData.properties?.hashed_token;
    const resetLink = hashedToken
      ? `${appBaseUrl}/reset-password?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`
      : null;

    if (!resetLink) {
      console.error('No token hash in response');
      return new Response(
        JSON.stringify({ success: true }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    console.log('Generated password reset app link for:', email);

    // Get FROM_EMAIL from environment
    const fromEmail = Deno.env.get("FROM_EMAIL");
    if (!fromEmail) {
      console.error('FROM_EMAIL environment variable is not set');
      return new Response(
        JSON.stringify({ error: "Email configuration error" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    console.log('Sending email from:', fromEmail);

    // Send email with Resend
    const emailResponse = await resend.emails.send({
      from: fromEmail,
      to: [email],
      subject: "🔐 Wachtwoord resetten - AllParts Route",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Wachtwoord Resetten</title>
          </head>
          <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
            <table role="presentation" style="width: 100%; border-collapse: collapse;">
              <tr>
                <td align="center" style="padding: 40px 0;">
                  <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                    
                    <!-- Header with gradient -->
                    <tr>
                      <td style="background: linear-gradient(135deg, hsl(222.2, 84%, 4.9%) 0%, hsl(217.2, 91.2%, 59.8%) 100%); padding: 40px 30px; text-align: center;">
                        <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">AllParts Route</h1>
                      </td>
                    </tr>
                    
                    <!-- Content -->
                    <tr>
                      <td style="padding: 40px 30px;">
                        <h2 style="color: #1a1a1a; margin: 0 0 20px 0; font-size: 24px; font-weight: 600;">Wachtwoord Resetten</h2>
                        
                        <p style="color: #4a5568; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                          We hebben een verzoek ontvangen om het wachtwoord van je AllParts Route account te resetten.
                        </p>
                        
                        <p style="color: #4a5568; font-size: 16px; line-height: 1.6; margin: 0 0 30px 0;">
                          Klik op de onderstaande knop om een nieuw wachtwoord in te stellen:
                        </p>
                        
                        <!-- Button -->
                        <table role="presentation" style="margin: 0 auto 30px auto;">
                          <tr>
                            <td style="border-radius: 6px; background-color: #22c55e;">
                              <a href="${resetLink}" target="_blank" style="display: inline-block; padding: 16px 40px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600; border-radius: 6px;">
                                Wachtwoord Resetten
                              </a>
                            </td>
                          </tr>
                        </table>
                        
                        <!-- Warning box -->
                        <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 0 0 20px 0; border-radius: 4px;">
                          <p style="color: #92400e; font-size: 14px; line-height: 1.6; margin: 0;">
                            <strong>Let op:</strong> Deze link is 24 uur geldig. Als je je wachtwoord niet wilt resetten, kun je deze email negeren.
                          </p>
                        </div>
                        
                        <p style="color: #718096; font-size: 14px; line-height: 1.6; margin: 0;">
                          Als de knop niet werkt, kopieer en plak deze link in je browser:
                        </p>
                        <p style="color: #3b82f6; font-size: 14px; line-height: 1.6; margin: 10px 0 0 0; word-break: break-all;">
                          ${resetLink}
                        </p>
                      </td>
                    </tr>
                    
                    <!-- Footer -->
                    <tr>
                      <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
                        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0 0 10px 0;">
                          Deze email is automatisch gegenereerd door AllParts Route.
                        </p>
                        <p style="color: #9ca3af; font-size: 12px; line-height: 1.6; margin: 0;">
                          © ${new Date().getFullYear()} AllParts Route. Alle rechten voorbehouden.
                        </p>
                      </td>
                    </tr>
                    
                  </table>
                </td>
              </tr>
            </table>
          </body>
        </html>
      `,
    });

    console.log('Email sent successfully:', emailResponse);

    return new Response(
      JSON.stringify({ success: true }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  } catch (error: any) {
    console.error("Error in send-password-reset-email function:", error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
