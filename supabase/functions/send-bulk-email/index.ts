import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface BulkEmailRequest {
  recipient_group: 'admins' | 'customers';
  subject: string;
  message: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify user is super admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is super admin
    const { data: userRoles, error: rolesError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'super_admin')
      .single();

    if (rolesError || !userRoles) {
      return new Response(
        JSON.stringify({ error: 'Access denied. Super admin only.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Rate limiting: 5 bulk emails per hour per super admin
    const { data: rateLimitOk } = await supabase.rpc('check_rate_limit', {
      p_identifier: user.id,
      p_action: 'send_bulk_email',
      p_max_requests: 5,
      p_window_minutes: 60
    })

    if (!rateLimitOk) {
      return new Response(
        JSON.stringify({ error: 'Te veel bulk emails verstuurd. Probeer het over een uur opnieuw.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { recipient_group, subject, message }: BulkEmailRequest = await req.json();

    // Validate input
    if (!recipient_group || !subject || !message) {
      return new Response(
        JSON.stringify({ error: 'recipient_group, subject, and message are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!['admins', 'customers'].includes(recipient_group)) {
      return new Response(
        JSON.stringify({ error: 'recipient_group must be either "admins" or "customers"' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get recipients based on group
    let recipients: string[] = [];

    if (recipient_group === 'admins') {
      // Get all admin and super_admin users
      const { data: adminUsers, error: adminError } = await supabase
        .from('user_roles')
        .select(`
          user_id,
          profiles!inner (
            email,
            is_active
          )
        `)
        .in('role', ['admin', 'super_admin'])
        .eq('profiles.is_active', true);

      if (adminError) {
        console.error('Error fetching admins:', adminError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch admin recipients' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      recipients = adminUsers
        .map((u: any) => u.profiles?.email)
        .filter((email: string | undefined) => email);

    } else if (recipient_group === 'customers') {
      // Get all active customer users
      const { data: customerUsers, error: customerError } = await supabase
        .from('customer_users')
        .select('email')
        .eq('is_active', true);

      if (customerError) {
        console.error('Error fetching customers:', customerError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch customer recipients' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      recipients = customerUsers
        .map((u: any) => u.email)
        .filter((email: string) => email);
    }

    // Remove duplicates
    recipients = [...new Set(recipients)];

    if (recipients.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'No recipients found in the selected group',
          emails_sent: 0 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Sending bulk email to ${recipients.length} recipients in group: ${recipient_group}`);

    // Initialize Resend
    const resend = new Resend(Deno.env.get('RESEND_API_KEY'));

    // HTML-escape user content to prevent injection
    const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

    // Create HTML email
    const htmlMessage = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              background-color: #2563eb;
              color: white;
              padding: 20px;
              border-radius: 8px 8px 0 0;
              text-align: center;
            }
            .content {
              background-color: #f9fafb;
              padding: 30px;
              border-radius: 0 0 8px 8px;
            }
            .message {
              background-color: white;
              padding: 20px;
              border-radius: 8px;
              border-left: 4px solid #2563eb;
            }
            .footer {
              text-align: center;
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #e5e7eb;
              color: #6b7280;
              font-size: 14px;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 style="margin: 0;">AllParts Route</h1>
          </div>
          <div class="content">
            <h2>${safeSubject}</h2>
            <div class="message">
              ${safeMessage}
            </div>
            <div class="footer">
              <p>Dit is een geautomatiseerde e-mail van AllParts Route.<br>
              Gelieve niet te antwoorden op dit bericht.</p>
            </div>
          </div>
        </body>
      </html>
    `;

    // Send emails in batches to avoid rate limits
    const batchSize = 100;
    let successCount = 0;
    let failureCount = 0;

    for (let i = 0; i < recipients.length; i += batchSize) {
      const batch = recipients.slice(i, i + batchSize);
      
      try {
        const { error: emailError } = await resend.emails.send({
          from: 'AllParts Route <no-reply@allpartsroute.com>',
          to: batch,
          subject: subject,
          html: htmlMessage,
        });

        if (emailError) {
          console.error(`Error sending batch ${i / batchSize + 1}:`, emailError);
          failureCount += batch.length;
        } else {
          successCount += batch.length;
        }
      } catch (batchError) {
        console.error(`Exception sending batch ${i / batchSize + 1}:`, batchError);
        failureCount += batch.length;
      }

      // Small delay between batches to avoid rate limiting
      if (i + batchSize < recipients.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    console.log(`Bulk email complete: ${successCount} sent, ${failureCount} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        emails_sent: successCount,
        emails_failed: failureCount,
        total_recipients: recipients.length,
        recipient_group: recipient_group
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});