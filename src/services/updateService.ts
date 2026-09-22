import type { AppUpdateInfo } from '../types';

export const CURRENT_APP_VERSION = '1.4.0';
const GITHUB_REPO = 'AbhaySingh97/Diagram-AI';

/**
 * Compare two semver strings (e.g. "1.0.8" vs "1.0.4")
 * Returns 1 if v1 > v2, -1 if v1 < v2, 0 if equal.
 */
export function compareVersions(v1: string, v2: string): number {
  const clean1 = v1.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const clean2 = v2.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);

  const maxLen = Math.max(clean1.length, clean2.length, 3);
  for (let i = 0; i < maxLen; i++) {
    const num1 = clean1[i] || 0;
    const num2 = clean2[i] || 0;
    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }
  return 0;
}

/**
 * Checks GitHub Releases API for the latest published release and Windows .exe installer
 */
export async function checkForAppUpdate(currentVersion = CURRENT_APP_VERSION): Promise<AppUpdateInfo> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: {
        Accept: 'application/vnd.github.v3+json'
      },
      signal: controller.signal
    });

    clearTimeout(timeout);

    if (!res.ok) {
      // Fallback: fetch release list
      const listRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=1`, {
        headers: { Accept: 'application/vnd.github.v3+json' }
      });
      if (listRes.ok) {
        const list = await listRes.json();
        if (Array.isArray(list) && list.length > 0) {
          return processReleaseData(list[0], currentVersion);
        }
      }
      return {
        hasUpdate: false,
        currentVersion,
        latestVersion: currentVersion
      };
    }

    const data = await res.json();
    return processReleaseData(data, currentVersion);
  } catch (err) {
    console.warn('Could not check GitHub releases:', err);
    return {
      hasUpdate: false,
      currentVersion,
      latestVersion: currentVersion
    };
  }
}

function processReleaseData(data: any, currentVersion: string): AppUpdateInfo {
  const latestTag = (data.tag_name || data.name || '').replace(/^v/i, '');
  const isNewer = compareVersions(latestTag, currentVersion) > 0;

  // Find Windows installer .exe in assets
  let downloadUrl = data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`;
  let assetName = `Diagram-AI-Setup-${latestTag}.exe`;

  if (Array.isArray(data.assets) && data.assets.length > 0) {
    const exeAsset = data.assets.find((a: any) =>
      a.name?.toLowerCase().endsWith('.exe') && !a.name?.toLowerCase().includes('blockmap')
    );
    if (exeAsset && exeAsset.browser_download_url) {
      downloadUrl = exeAsset.browser_download_url;
      assetName = exeAsset.name;
    }
  }

  return {
    hasUpdate: isNewer,
    currentVersion,
    latestVersion: latestTag || currentVersion,
    releaseNotes: data.body || '',
    downloadUrl,
    assetName,
    publishedAt: data.published_at
  };
}

/**
 * Triggers direct in-browser / in-app file download of the latest installer .exe
 */
export function triggerDirectDownload(url: string, filename?: string) {
  const a = document.createElement('a');
  a.href = url;
  if (filename) {
    a.download = filename;
  }
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
  }, 200);
}
