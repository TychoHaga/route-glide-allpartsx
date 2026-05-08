import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const AUTO_TIME_TRACKING_SECRET = Deno.env.get('AUTO_TIME_TRACKING_SECRET');

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface LocationData {
  driver_id: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

interface CompanyTimeSettings {
  company_id: string;
  auto_start_time: string;
  auto_stop_time: string;
  auto_tracking_enabled: boolean;
  idle_timeout_minutes: number;
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Debug: Log incoming headers (names only, not values)
  const headerNames = Array.from(req.headers.keys());
  console.log('📥 Incoming headers:', headerNames.join(', '));
  console.log('🔐 AUTO_TIME_TRACKING_SECRET present in env:', Boolean(AUTO_TIME_TRACKING_SECRET));

  // Validate auto-tracking secret with fallback
  const headerSecret = req.headers.get('x-auto-tracking-secret');
  let bodySecret: string | null = null;
  
  // Try to get secret from body as fallback
  try {
    const clonedReq = req.clone();
    const body = await clonedReq.json();
    bodySecret = body?.secret ?? null;
  } catch (e) {
    // Body is not JSON or doesn't have secret, that's ok
  }

  const providedSecret = headerSecret ?? bodySecret;
  const secretSource = headerSecret ? 'header' : (bodySecret ? 'body' : 'none');
  
  console.log(`🔍 Secret source: ${secretSource}`);
  
  if (!AUTO_TIME_TRACKING_SECRET || !providedSecret || providedSecret !== AUTO_TIME_TRACKING_SECRET) {
    const maskedProvided = providedSecret ? `${providedSecret.slice(0, 4)}...${providedSecret.slice(-4)}` : 'none';
    const maskedEnv = AUTO_TIME_TRACKING_SECRET ? `${AUTO_TIME_TRACKING_SECRET.slice(0, 4)}...${AUTO_TIME_TRACKING_SECRET.slice(-4)}` : 'none';
    console.error(`❌ Secret validation failed | provided: ${maskedProvided} | env: ${maskedEnv} | source: ${secretSource}`);
    return new Response(
      JSON.stringify({ error: 'Unauthorized - Invalid auto-tracking secret' }),
      { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }

  console.log('✅ Secret validated successfully via', secretSource);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )

  try {
    console.log('Starting auto time tracking process...');
    
    const currentTime = new Date();
    const currentTimeStr = currentTime.toTimeString().slice(0, 8); // HH:MM:SS format
    const currentDate = currentTime.toISOString().slice(0, 10); // YYYY-MM-DD format
    
    // Get all companies with auto-tracking enabled
    const { data: timeSettings, error: settingsError } = await supabase
      .from('company_time_settings')
      .select('*')
      .eq('auto_tracking_enabled', true);

    if (settingsError) {
      console.error('Error fetching time settings:', settingsError);
      throw settingsError;
    }

    console.log(`Found ${timeSettings?.length || 0} companies with auto-tracking enabled`);

    for (const settings of timeSettings || []) {
      console.log(`Processing company ${settings.company_id}`);
      
      // Get all active drivers for this company
      const { data: drivers, error: driversError } = await supabase
        .from('profiles')
        .select(`
          id, 
          name,
          user_roles!inner(role)
        `)
        .eq('company_id', settings.company_id)
        .eq('user_roles.role', 'driver')
        .eq('is_active', true)
        .eq('approved', true);

      if (driversError) {
        console.error('Error fetching drivers:', driversError);
        continue;
      }

      for (const driver of drivers || []) {
        await processDriverTimeTracking(supabase, driver, settings as CompanyTimeSettings, currentTime, currentTimeStr, currentDate);
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Auto time tracking processed successfully',
        timestamp: currentTime.toISOString()
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );

  } catch (error) {
    console.error('Auto time tracking error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Auto time tracking failed', 
        details: error.message 
      }),
      { 
        status: 500, 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
});

async function processDriverTimeTracking(
  supabase: any,
  driver: any,
  settings: CompanyTimeSettings,
  currentTime: Date,
  currentTimeStr: string,
  currentDate: string
) {
  try {
    console.log(`Processing driver ${driver.name} (${driver.id})`);

    // Check if driver has an active time entry today
    const { data: activeEntry, error: activeError } = await supabase
      .from('time_entries')
      .select('*')
      .eq('user_id', driver.id)
      .eq('status', 'active')
      .gte('start_time', currentDate + 'T00:00:00.000Z')
      .lte('start_time', currentDate + 'T23:59:59.999Z')
      .maybeSingle();

    if (activeError) {
      console.error('Error checking active entry:', activeError);
      return;
    }

    // Get driver's latest location to check if they're active
    const { data: latestLocation, error: locationError } = await supabase
      .from('driver_locations')
      .select('*')
      .eq('driver_id', driver.id)
      .eq('is_active', true)
      .order('timestamp', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (locationError) {
      console.error('Error fetching location:', locationError);
      return;
    }

    // Check if it's time to start tracking
    const shouldStart = shouldStartTracking(currentTimeStr, settings.auto_start_time, activeEntry, latestLocation);
    
    // Check if it's time to stop tracking
    const shouldStop = shouldStopTracking(currentTimeStr, settings.auto_stop_time, activeEntry, latestLocation, settings.idle_timeout_minutes);

    if (shouldStart && !activeEntry) {
      await startAutoTimeEntry(supabase, driver, settings, currentTime);
    } else if (shouldStop && activeEntry) {
      await stopAutoTimeEntry(supabase, activeEntry, currentTime);
    } else if (activeEntry && latestLocation) {
      // Update last location timestamp for active entries
      await updateLocationTimestamp(supabase, activeEntry, latestLocation.timestamp);
    }

  } catch (error) {
    console.error(`Error processing driver ${driver.id}:`, error);
  }
}

function shouldStartTracking(
  currentTime: string,
  startTime: string,
  activeEntry: any,
  latestLocation: any
): boolean {
  // Don't start if already tracking
  if (activeEntry) return false;

  // Check if current time is at or after start time
  const isAfterStartTime = currentTime >= startTime;
  
  // Check if driver has recent location data (active in last 10 minutes)
  const hasRecentLocation = latestLocation && 
    new Date(latestLocation.timestamp).getTime() > Date.now() - (10 * 60 * 1000);

  return isAfterStartTime && hasRecentLocation;
}

function shouldStopTracking(
  currentTime: string,
  stopTime: string,
  activeEntry: any,
  latestLocation: any,
  idleTimeoutMinutes: number
): boolean {
  if (!activeEntry) return false;

  // Stop if after stop time (17:00)
  const isAfterStopTime = currentTime >= stopTime;
  if (isAfterStopTime) return true;

  // Stop if driver has been idle (no location updates)
  if (latestLocation) {
    const lastLocationTime = new Date(latestLocation.timestamp);
    const idleTime = Date.now() - lastLocationTime.getTime();
    const idleThreshold = idleTimeoutMinutes * 60 * 1000; // Convert to milliseconds
    
    if (idleTime > idleThreshold) {
      console.log(`Driver ${activeEntry.user_id} idle for ${Math.round(idleTime / 60000)} minutes`);
      return true;
    }
  }

  return false;
}

async function startAutoTimeEntry(
  supabase: any,
  driver: any,
  settings: CompanyTimeSettings,
  currentTime: Date
) {
  try {
    console.log(`Starting auto time entry for driver ${driver.name}`);
    
    const isWeekend = currentTime.getDay() === 0 || currentTime.getDay() === 6;

    const { data, error } = await supabase
      .from('time_entries')
      .insert({
        company_id: settings.company_id,
        user_id: driver.id,
        start_time: currentTime.toISOString(),
        is_weekend: isWeekend,
        status: 'active',
        auto_started: true,
        notes: 'Automatically started'
      })
      .select()
      .single();

    if (error) {
      console.error('Error starting auto time entry:', error);
      return;
    }

    console.log(`Successfully started time tracking for ${driver.name}`);
    
    // Create notification for driver
    await supabase
      .from('notifications')
      .insert({
        user_id: driver.id,
        company_id: settings.company_id,
        title: 'Time Tracking Started',
        message: 'Your time tracking has been automatically started.',
        type: 'info',
        priority: 'normal'
      });

  } catch (error) {
    console.error('Error in startAutoTimeEntry:', error);
  }
}

async function stopAutoTimeEntry(
  supabase: any,
  activeEntry: any,
  currentTime: Date
) {
  try {
    console.log(`Stopping auto time entry for user ${activeEntry.user_id}`);

    const { error } = await supabase
      .from('time_entries')
      .update({
        end_time: currentTime.toISOString(),
        status: 'completed',
        auto_stopped: true,
        notes: activeEntry.notes ? 
          `${activeEntry.notes} | Automatically stopped` : 
          'Automatically stopped'
      })
      .eq('id', activeEntry.id);

    if (error) {
      console.error('Error stopping auto time entry:', error);
      return;
    }

    console.log(`Successfully stopped time tracking for user ${activeEntry.user_id}`);

    // Create notification for driver
    await supabase
      .from('notifications')
      .insert({
        user_id: activeEntry.user_id,
        company_id: activeEntry.company_id,
        title: 'Time Tracking Stopped',
        message: 'Your time tracking has been automatically stopped.',
        type: 'info',
        priority: 'normal'
      });

  } catch (error) {
    console.error('Error in stopAutoTimeEntry:', error);
  }
}

async function updateLocationTimestamp(
  supabase: any,
  activeEntry: any,
  locationTimestamp: string
) {
  try {
    await supabase
      .from('time_entries')
      .update({
        last_location_update: locationTimestamp
      })
      .eq('id', activeEntry.id);
  } catch (error) {
    console.error('Error updating location timestamp:', error);
  }
}