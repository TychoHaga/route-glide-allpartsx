import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface InvitationRequest {
  email: string;
  name: string;
  role: string;
  companyId?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('🔗 create-invitation-link v3 - secured with admin verification');
    
    // Initialize admin client first for auth check
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      }
    });

    // Verify JWT and get user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('❌ No authorization header');
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: No authorization header' }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      console.error('❌ Invalid token:', authError);
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized: Invalid token' }),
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
        JSON.stringify({ success: false, error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const callerIsSuperAdmin = userRoles.some(r => r.role === 'super_admin');
    console.log('✅ Admin verified:', userRoles[0].role);

    // Rate limiting: 20 invitations per hour per user
    const { data: rateLimitOk } = await supabase.rpc('check_rate_limit', {
      p_identifier: user.id,
      p_action: 'create_invitation_link',
      p_max_requests: 20,
      p_window_minutes: 60
    })

    if (!rateLimitOk) {
      console.error('❌ Rate limit exceeded for user:', user.id);
      return new Response(
        JSON.stringify({ success: false, error: 'Te veel uitnodigingen verstuurd. Probeer het over een uur opnieuw.' }),
        { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    
    const { email, name, role, companyId }: InvitationRequest = await req.json();

    // Prevent privilege escalation: only super_admins can assign super_admin role
    const allowedRoles = ['admin', 'balie', 'driver', 'customer'];
    if (role === 'super_admin' && !callerIsSuperAdmin) {
      console.error('❌ Privilege escalation attempt: admin tried to create super_admin');
      return new Response(
        JSON.stringify({ success: false, error: 'Alleen super admins kunnen super admin accounts aanmaken' }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    if (!allowedRoles.includes(role) && role !== 'super_admin') {
      return new Response(
        JSON.stringify({ success: false, error: 'Ongeldige rol opgegeven' }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    
    console.log('📝 Creating invitation for:', email);

    // Check if user already exists
    console.log('🔍 Checking if user already exists...');
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(u => u.email === email);

    let userId: string;
    let isNewUser = false;
    const tempPassword = crypto.randomUUID().substring(0, 12);

    if (existingUser) {
      console.log('✅ User already exists:', existingUser.id);
      userId = existingUser.id;

      // Update profile and role if needed
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          approved: true,
          is_active: true,
        })
        .eq('id', userId);

      if (profileError) {
        console.error('⚠️ Error updating profile:', profileError);
      } else {
        console.log('✅ Profile updated');
      }

      // Ensure role is set
      const { error: roleError } = await supabase
        .from('user_roles')
        .upsert({
          user_id: userId,
          role: role,
          company_id: companyId,
          assigned_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id,role'
        });

      if (roleError) {
        console.error('⚠️ Error setting role:', roleError);
      } else {
        console.log('✅ Role assigned');
      }
    } else {
      console.log('🔐 Generated temporary password for new user');
      isNewUser = true;

      // Create new user
      const { data: user, error: createError } = await supabase.auth.admin.createUser({
        email: email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: {
          name: name,
          role: role,
          company_id: companyId,
        }
      });

      if (createError) {
        console.error('❌ Error creating user:', createError);
        throw new Error(`Failed to create user: ${createError.message}`);
      }

      console.log('✅ User created:', user.user?.id);
      userId = user.user!.id;

      // Update profile and set approved status for new user
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          approved: true,
          is_active: true,
        })
        .eq('id', userId);

      if (profileError) {
        console.error('❌ Error updating profile:', profileError);
      } else {
        console.log('✅ Profile approved');
      }

      // Ensure role is set for new user
      const { error: roleError } = await supabase
        .from('user_roles')
        .upsert({
          user_id: userId,
          role: role,
          company_id: companyId,
          assigned_at: new Date().toISOString(),
        }, {
          onConflict: 'user_id,role'
        });

      if (roleError) {
        console.error('❌ Error setting role:', roleError);
      } else {
        console.log('✅ Role assigned');
      }
    }

    // Generate password reset link
    const { data: resetData, error: resetError } = await supabase.auth.admin.generateLink({
      type: 'recovery',
      email: email,
      options: {
        redirectTo: 'https://allpartsroute.com/reset-password'
      }
    });

    if (resetError) {
      console.error('❌ Error generating reset link:', resetError);
      throw new Error(`Failed to generate reset link: ${resetError.message}`);
    }

    console.log('🔗 Reset link generated successfully');

    const roleNames = {
      'admin': 'Beheerder',
      'super_admin': 'Super Admin',
      'driver': 'Chauffeur'
    };

    // Return shareable invitation data
    const invitationData: any = {
      success: true,
      user_id: userId,
      email: email,
      name: name,
      role: roleNames[role as keyof typeof roleNames] || role,
      reset_link: resetData.properties?.action_link,
      temp_password: isNewUser ? tempPassword : undefined,
      is_new_user: isNewUser,
      instructions: {
        nl: [
          "1. Klik op de uitnodigingslink om je wachtwoord in te stellen",
          "2. Gebruik je e-mailadres om in te loggen",
          "3. Stel een nieuw, veilig wachtwoord in",
          "4. Je account is nu actief en klaar voor gebruik"
        ],
        share_message: `${isNewUser ? 'Welkom bij' : 'Uitnodiging voor'} AllPartsRoute! 

Naam: ${name}
Email: ${email}
Rol: ${roleNames[role as keyof typeof roleNames] || role}

Uitnodigingslink: ${resetData.properties?.action_link}

Instructies:
1. Klik op de uitnodigingslink
2. Stel een nieuw wachtwoord in
3. Log in met je nieuwe gegevens

Bewaar deze informatie veilig.`
      }
    };

    console.log(`✅ Invitation ${isNewUser ? 'created' : 'regenerated'} successfully`);

    // Automatically send welcome email via Resend
    const fromEmail = Deno.env.get("FROM_EMAIL");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (fromEmail && resendApiKey && fromEmail.includes('@')) {
      try {
        const resend = new Resend(resendApiKey);
        const resetLink = resetData.properties?.action_link;
        
        const html = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 40px 0;">
                    <table role="presentation" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                      <tr>
                        <td style="background: linear-gradient(135deg, hsl(222.2, 84%, 4.9%) 0%, hsl(217.2, 91.2%, 59.8%) 100%); padding: 40px 30px; text-align: center;">
                          <h1 style="color: #ffffff; margin: 0; font-size: 28px; font-weight: 600;">🎉 Welkom bij AllParts Route!</h1>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 40px 30px;">
                          <p style="color: #4a5568; font-size: 16px; line-height: 1.6;">Hallo ${name},</p>
                          <p style="color: #4a5568; font-size: 16px; line-height: 1.6;">Je account is aangemaakt. Klik op de knop hieronder om je wachtwoord in te stellen en direct te beginnen.</p>
                          
                          <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid hsl(217.2, 91.2%, 59.8%);">
                            <p style="margin: 5px 0; color: #4a5568;"><strong>📧 Email:</strong> ${email}</p>
                            <p style="margin: 5px 0; color: #4a5568;"><strong>👤 Rol:</strong> ${roleNames[role as keyof typeof roleNames] || role}</p>
                          </div>

                          <table role="presentation" style="margin: 30px auto;">
                            <tr>
                              <td style="border-radius: 6px; background-color: #22c55e;">
                                <a href="${resetLink}" target="_blank" style="display: inline-block; padding: 16px 40px; color: #ffffff; text-decoration: none; font-size: 16px; font-weight: 600;">
                                  🔐 Stel je wachtwoord in
                                </a>
                              </td>
                            </tr>
                          </table>

                          <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 20px 0; border-radius: 4px;">
                            <p style="color: #92400e; font-size: 14px; margin: 0;"><strong>⚠️ Belangrijk:</strong> Deze link is 24 uur geldig.</p>
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <td style="background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb;">
                          <p style="color: #9ca3af; font-size: 12px; margin: 0;">© ${new Date().getFullYear()} AllParts Route</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
          </html>
        `;

        const emailResponse = await resend.emails.send({
          from: fromEmail,
          to: [email],
          subject: `🎉 Welkom bij AllParts Route - Stel je wachtwoord in`,
          html,
        });

        if (emailResponse.error) {
          console.error('⚠️ Email send failed:', emailResponse.error);
          invitationData.email_sent = false;
          invitationData.email_error = 'Email delivery failed';
        } else {
          console.log('✅ Welcome email sent successfully:', emailResponse.data);
          invitationData.email_sent = true;
        }
      } catch (emailErr: any) {
        console.error('⚠️ Email sending error:', emailErr.message);
        invitationData.email_sent = false;
        invitationData.email_error = emailErr.message;
      }
    } else {
      console.warn('⚠️ Email not sent: FROM_EMAIL or RESEND_API_KEY not configured');
      invitationData.email_sent = false;
      invitationData.email_error = 'Email configuration missing';
    }

    return new Response(JSON.stringify(invitationData), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });

  } catch (error: any) {
    console.error("❌ Error creating invitation:", error);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: 'Internal server error' 
      }),
      { 
        status: 500, 
        headers: { "Content-Type": "application/json", ...corsHeaders } 
      }
    );
  }
};

serve(handler);