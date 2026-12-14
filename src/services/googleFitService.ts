const GOOGLE_FIT_SCOPE = 'https://www.googleapis.com/auth/fitness.activity.read';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let gsiLoadedPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((window as any).google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiLoadedPromise) return gsiLoadedPromise;

  gsiLoadedPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Không thể tải Google Identity Services.'));
    document.head.appendChild(script);
  });

  return gsiLoadedPromise;
}

const DEFAULT_GOOGLE_FIT_CLIENT_ID =
  '884472396739-nu4alf1ckv1d20ekk11lf0cu67jbg2l9.apps.googleusercontent.com';

export function getDefaultGoogleClientId(): string {
  return (
    (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ||
    localStorage.getItem('nutrimint_google_fit_client_id') ||
    DEFAULT_GOOGLE_FIT_CLIENT_ID
  );
}

export async function requestGoogleFitToken(clientId: string): Promise<string> {
  if (!clientId.trim()) {
    throw new Error(
      'Cần nhập Google OAuth Client ID (hoặc đặt biến VITE_GOOGLE_CLIENT_ID) để kết nối Google Fit.'
    );
  }
  await loadGoogleIdentityScript();

  return new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const oauth2 = (window as any).google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error('Google OAuth2 chưa sẵn sàng.'));
      return;
    }

    const tokenClient = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: GOOGLE_FIT_SCOPE,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      callback: (resp: any) => {
        if (resp?.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        if (resp?.access_token) {
          resolve(resp.access_token as string);
        } else {
          reject(new Error('Không nhận được Access Token từ Google Fit.'));
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: 'consent' });
  });
}

export async function fetchGoogleFitDailySummary(
  accessToken: string,
  dateISO: string
): Promise<{ steps: number; activeCalories: number; distanceKm: number }> {
  const startMs = new Date(`${dateISO}T00:00:00`).getTime();
  const endMs = new Date(`${dateISO}T23:59:59`).getTime();

  const res = await fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      aggregateBy: [
        { dataTypeName: 'com.google.step_count.delta' },
        { dataTypeName: 'com.google.calories.expended' },
        { dataTypeName: 'com.google.distance.delta' },
      ],
      bucketByTime: { durationMillis: endMs - startMs + 1000 },
      startTimeMillis: startMs,
      endTimeMillis: endMs,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Lỗi Google Fit API (${res.status}): ${errText.slice(0, 150)}`);
  }

  const data = await res.json();
  let steps = 0;
  let calories = 0;
  let distanceMeters = 0;

  const bucket = data?.bucket?.[0];
  if (bucket?.dataset) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const ds of bucket.dataset as any[]) {
      const dsId: string = ds.dataSourceId || '';
      for (const point of ds.point || []) {
        for (const val of point.value || []) {
          if (dsId.includes('step_count')) {
            steps += Number(val.intVal || val.fpVal || 0);
          } else if (dsId.includes('calories')) {
            calories += Number(val.fpVal || val.intVal || 0);
          } else if (dsId.includes('distance')) {
            distanceMeters += Number(val.fpVal || val.intVal || 0);
          }
        }
      }
    }
  }

  return {
    steps: Math.max(0, Math.round(steps)),
    activeCalories: Math.max(0, Math.round(calories)),
    distanceKm: Number((distanceMeters / 1000).toFixed(2)),
  };
}
