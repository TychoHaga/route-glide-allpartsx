import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ADMIN_EMAIL = Deno.env.get("ADMIN_EMAIL");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface NotificationRequest {
  type: 'new_user_registration';
  user: {
    id: string;
    email: string;
    name: string;
    created_at: string;
  };
}

const handler = async (req: Request): Promise<Response> => {
  console.log('notify-admin function called');
  
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify JWT token and get verified user identity
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Create Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify the caller's identity from JWT
    const token = authHeader.replace('Bearer ', '');
    const { data: { user: callerUser }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !callerUser) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const requestBody = await req.text();
    const { type, user }: NotificationRequest = JSON.parse(requestBody);

    // Rate limiting: use verified caller ID, not body-supplied email
    const { data: rateLimitOk } = await supabase.rpc('check_rate_limit', {
      p_identifier: callerUser.id,
      p_action: 'notify_admin',
      p_max_requests: 10,
      p_window_minutes: 60
    })

    if (!rateLimitOk) {
      return new Response(
        JSON.stringify({ error: "Te veel meldingen verstuurd. Probeer het over een uur opnieuw." }),
        { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (!resendApiKey) {
      console.error('RESEND_API_KEY not found');
      return new Response(
        JSON.stringify({ error: "RESEND_API_KEY not configured" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    if (!ADMIN_EMAIL) {
      console.error('ADMIN_EMAIL not found');
      return new Response(
        JSON.stringify({ error: "ADMIN_EMAIL not configured" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    const resend = new Resend(resendApiKey);

    if (type === 'new_user_registration') {
      console.log('Sending email notification for new user:', user.email);
      
      const emailResponse = await resend.emails.send({
        from: "AllParts Route Glide <noreply@resend.dev>",
        to: [ADMIN_EMAIL],
        subject: "Nieuwe gebruiker registratie - AllParts Route Glide",
        html: `
          <h1>Nieuwe gebruiker registratie</h1>
          <p>Er heeft zich een nieuwe gebruiker geregistreerd die wacht op goedkeuring:</p>
          
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3>Gebruiker Details:</h3>
            <p><strong>Naam:</strong> ${user.name}</p>
            <p><strong>Email:</strong> ${user.email}</p>
            <p><strong>Registratie datum:</strong> ${new Date(user.created_at).toLocaleString('nl-NL')}</p>
          </div>
          
          <p>Log in op het AllParts Route Glide admin dashboard om deze gebruiker goed te keuren of af te wijzen.</p>
          
          <p>Met vriendelijke groet,<br>AllParts Route Glide Systeem</p>
        `,
      });

      console.log("Admin notification email sent successfully:", emailResponse);

      if (emailResponse.error) {
        console.error("Resend error:", emailResponse.error);
        throw new Error(`Email sending failed: ${emailResponse.error}`);
      }

      return new Response(JSON.stringify({ 
        success: true, 
        email_id: emailResponse.data?.id 
      }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      });
    }

    return new Response(
      JSON.stringify({ error: "Unknown notification type" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in notify-admin function:", error);
    return new Response(
      JSON.stringify({ error: "An internal error occurred" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);