import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.9";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PushNotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  action_url?: string;
  type?: string;
  priority?: string;
  targetUserId?: string;
  companyId?: string;
}

// Convert base64url to Uint8Array for crypto operations
function base64UrlToUint8Array(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - base64.length % 4) % 4);
  const binary = atob(base64 + padding);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

// Convert Uint8Array to base64url
function uint8ArrayToBase64Url(array: Uint8Array): string {
  return btoa(String.fromCharCode(...array))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function sendWebPush(subscription: any, payload: PushNotificationPayload): Promise<{ success: boolean; status?: number; error?: string }> {
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidSubject = Deno.env.get('VAPID_SUBJECT');
  
  if (!vapidPrivateKey || !vapidSubject || !vapidPublicKey) {
    console.error('VAPID configuration missing:', {
      hasPrivateKey: !!vapidPrivateKey,
      hasPublicKey: !!vapidPublicKey,
      hasSubject: !!vapidSubject
    });
    throw new Error('VAPID keys not configured properly');
  }

  try {
    // Parse private key - should be in PKCS8 format for P-256
    const privateKeyBuffer = base64UrlToUint8Array(vapidPrivateKey);
    
    // Import the private key for ECDSA signing
    let vapidKey;
    try {
      // Try importing as raw private key (32 bytes for P-256)
      if (privateKeyBuffer.length === 32) {
        vapidKey = await crypto.subtle.importKey(
          'raw',
          privateKeyBuffer,
          { name: 'ECDSA', namedCurve: 'P-256' },
          false,
          ['sign']
        );
      } else {
        // Try PKCS8 format
        vapidKey = await crypto.subtle.importKey(
          'pkcs8',
          privateKeyBuffer,
          { name: 'ECDSA', namedCurve: 'P-256' },
          false,
          ['sign']
        );
      }
    } catch (importError) {
      console.error('Failed to import VAPID private key:', importError);
      throw new Error('Invalid VAPID private key format');
    }

    // Create JWT for VAPID authentication
    const header = { typ: 'JWT', alg: 'ES256' };
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      aud: new URL(subscription.endpoint).origin,
      exp: now + 12 * 60 * 60, // 12 hours expiry
      sub: vapidSubject
    };

    const encodedHeader = uint8ArrayToBase64Url(new TextEncoder().encode(JSON.stringify(header)));
    const encodedClaims = uint8ArrayToBase64Url(new TextEncoder().encode(JSON.stringify(claims)));
    const unsignedToken = `${encodedHeader}.${encodedClaims}`;
    
    // Sign the JWT
    const signatureBuffer = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      vapidKey,
      new TextEncoder().encode(unsignedToken)
    );
    
    // Convert signature to base64url (note: Web Crypto returns IEEE P1363 format, we need to keep it)
    const encodedSignature = uint8ArrayToBase64Url(new Uint8Array(signatureBuffer));
    const vapidToken = `${unsignedToken}.${encodedSignature}`;

    // Prepare notification payload
    const notificationPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      icon: '/assets/allparts-a-logo-v2.png',
      badge: '/assets/allparts-a-logo-v2.png',
      data: {
        action_url: payload.action_url,
        type: payload.type,
        priority: payload.priority,
        timestamp: Date.now()
      }
    });

    // Send push notification to the push service
    const response = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `vapid t=${vapidToken}, k=${vapidPublicKey}`,
        'Content-Type': 'application/json',
        'TTL': '86400', // 24 hours TTL
        'Urgency': payload.priority === 'urgent' ? 'high' : 'normal'
      },
      body: notificationPayload
    });

    if (!response.ok) {
      const responseText = await response.text();
      console.error('Push notification failed:', {
        status: response.status,
        statusText: response.statusText,
        body: responseText,
        endpoint: subscription.endpoint.substring(0, 50) + '...'
      });
      return { success: false, status: response.status, error: responseText };
    }

    console.log('Push notification sent successfully to endpoint');
    return { success: true, status: response.status };
  } catch (error) {
    console.error('Error in sendWebPush:', error);
    return { success: false, error: 'Push notification delivery failed' };
  }
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Authenticate caller via JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Authorization header missing' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication token' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      );
    }

    const callerId = claimsData.claims.sub;

    // Authorize: only admin or super_admin may send push notifications
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', callerId)
      .in('role', ['admin', 'super_admin']);

    if (!roleData || roleData.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Insufficient permissions: admin or super_admin role required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    console.log(`Push notification authorized for user ${callerId} with role(s): ${roleData.map(r => r.role).join(', ')}`);

    const { payload }: { payload: PushNotificationPayload } = await req.json();

    if (!payload?.title || !payload?.body) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: title and body' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    console.log('Processing push notification:', {
      title: payload.title,
      targetUserId: payload.targetUserId,
      companyId: payload.companyId
    });

    // Build query for push subscriptions
    let subscriptionsQuery = supabase
      .from('push_subscriptions')
      .select('*')
      .eq('is_active', true);

    if (payload.targetUserId) {
      subscriptionsQuery = subscriptionsQuery.eq('user_id', payload.targetUserId);
    } else if (payload.companyId) {
      // Get all users from the company
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id')
        .eq('company_id', payload.companyId)
        .eq('is_active', true);
      
      if (profilesError) {
        console.error('Error fetching company profiles:', profilesError);
      }
      
      if (profiles && profiles.length > 0) {
        const userIds = profiles.map(p => p.id);
        subscriptionsQuery = subscriptionsQuery.in('user_id', userIds);
      } else {
        console.log('No active users found for company:', payload.companyId);
        return new Response(
          JSON.stringify({ message: 'No active users found for company', sent: 0 }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    const { data: subscriptions, error } = await subscriptionsQuery;

    if (error) {
      console.error('Error fetching subscriptions:', error);
      throw error;
    }

    if (!subscriptions || subscriptions.length === 0) {
      console.log('No active subscriptions found');
      return new Response(
        JSON.stringify({ message: 'No active subscriptions found', sent: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${subscriptions.length} active subscription(s)`);

    // Send push notifications to all subscriptions
    const results = await Promise.allSettled(
      subscriptions.map(async (subscription) => {
        const pushSubscription = {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.p256dh_key,
            auth: subscription.auth_key
          }
        };

        const result = await sendWebPush(pushSubscription, payload);
        
        // Handle subscription cleanup for invalid/expired subscriptions
        if (!result.success && (result.status === 410 || result.status === 404)) {
          console.log(`Deactivating invalid subscription for user ${subscription.user_id}`);
          await supabase
            .from('push_subscriptions')
            .update({ is_active: false })
            .eq('id', subscription.id);
        }
        
        return { 
          userId: subscription.user_id, 
          success: result.success,
          status: result.status,
          error: result.error
        };
      })
    );

    const successful = results.filter(
      r => r.status === 'fulfilled' && r.value.success
    ).length;
    const failed = results.length - successful;

    // Log detailed results for debugging
    console.log('Push notification results:', {
      total: subscriptions.length,
      successful,
      failed,
      details: results.map(r => r.status === 'fulfilled' ? r.value : { error: 'Promise rejected' })
    });

    return new Response(
      JSON.stringify({ 
        message: 'Push notifications processed',
        sent: successful,
        failed: failed,
        total: subscriptions.length 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in send-push-notification function:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});
