#!/usr/bin/env python3
"""Passt das mit `npx cap add android` erzeugte Android-Projekt an (Karate-Do Trainer).

Gleicher Aufbau wie im Fitness Trainer. Der Ordner android/ wird bei jedem Build neu erzeugt –
Änderungen gehören deshalb in dieses Skript, nicht in android/ selbst.
Aufruf (aus dem Projektordner, nach `cap add android`, vor `cap sync`): python3 scripts/prepare-android.py

Was passiert:
  1. MainActivity: Pinch-Zoom in der WebView einschalten (nur die Geste, ohne +/- Knöpfe)
  2. Status-/Navigationsleiste: Plugin „ThemeBars“ (Farbe + Symbolfarbe je Design, Aufruf in src/app/core/native/system-bars.ts)
     Drucken/PDF: Plugin „WebPrint“ (Android-Druckdienst, Aufruf in src/app/core/native/print.ts)
  3. Version: versionName aus src/app/core/version.ts, versionCode aus GITHUB_RUN_NUMBER bzw. Zeitstempel
  4. Feste Debug-Signatur (scripts/debug.keystore), damit neue APKs über die alte installiert werden können
  5. Startbild: einfarbig dunkel statt Capacitor-Logo, Leisten schon beim Start in App-Farbe
  6. Symbole: App-Icon (Tiger) aus public/icons (benötigt Pillow, sonst Standard-Symbol)
"""
import os, pathlib, re, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
AND = ROOT / 'android'
BG = '#0f172a'   # Dojo Dunkel; das gewählte Design färbt die Leisten nach dem Start um


def read(p): return pathlib.Path(p).read_text(encoding='utf-8')
def write(p, s): pathlib.Path(p).write_text(s, encoding='utf-8')
def die(msg): sys.exit(f'prepare-android: {msg}')


if not AND.is_dir(): die('Ordner android/ fehlt – zuerst `npx cap add android` ausführen.')
app_id = re.search(r"appId:\s*'([^']+)'", read(ROOT / 'capacitor.config.ts')).group(1)

# 1) MainActivity mit Zoom
java_dir = AND / 'app/src/main/java' / pathlib.Path(*app_id.split('.'))
java_dir.mkdir(parents=True, exist_ok=True)
write(java_dir / 'MainActivity.java', f'''package {app_id};

import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {{
  @Override
  public void onCreate(Bundle savedInstanceState) {{
    registerPlugin(ThemeBarsPlugin.class);   // Status-/Navigationsleiste einfärben
    registerPlugin(WebPrintPlugin.class);    // Drucken / „Als PDF speichern“ über den Android-Druckdienst
    super.onCreate(savedInstanceState);
  }}

  @Override
  public void onStart() {{
    super.onStart();
    // Pinch-Zoom wie im Browser: aufziehen, lesen, wieder zusammenziehen
    WebSettings s = getBridge().getWebView().getSettings();
    s.setSupportZoom(true);
    s.setBuiltInZoomControls(true);
    s.setDisplayZoomControls(false);   // keine +/- Knöpfe, nur die Geste
  }}
}}
''')

# 2) Plugin: Farbe der Status- und Navigationsleiste + passende Symbolfarbe
write(java_dir / 'ThemeBarsPlugin.java', f'''package {app_id};

import android.graphics.Color;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ThemeBars")
public class ThemeBarsPlugin extends Plugin {{
  @PluginMethod
  public void set(final PluginCall call) {{
    final String color = call.getString("color", "{BG}");
    final boolean light = Boolean.TRUE.equals(call.getBoolean("light", false));   // heller Hintergrund → dunkle Symbole
    getActivity().runOnUiThread(new Runnable() {{
      @Override
      public void run() {{
        try {{
          Window w = getActivity().getWindow();
          int c = Color.parseColor(color);
          w.setStatusBarColor(c);
          w.setNavigationBarColor(c);
          WindowInsetsControllerCompat ctl = WindowCompat.getInsetsController(w, w.getDecorView());
          ctl.setAppearanceLightStatusBars(light);
          ctl.setAppearanceLightNavigationBars(light);
          call.resolve();
        }} catch (Exception e) {{
          call.reject(e.getMessage());
        }}
      }}
    }});
  }}
}}
''')

# 2b) Plugin: Seite über den Android-Druckdienst drucken bzw. als PDF speichern (nutzt die @media-print-Styles)
write(java_dir / 'WebPrintPlugin.java', f'''package {app_id};

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WebPrint")
public class WebPrintPlugin extends Plugin {{
  @PluginMethod
  public void print(final PluginCall call) {{
    final String name = call.getString("name", "Karate-Do");
    getActivity().runOnUiThread(new Runnable() {{
      @Override
      public void run() {{
        try {{
          WebView web = getBridge().getWebView();
          PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
          PrintDocumentAdapter adapter = web.createPrintDocumentAdapter(name);
          pm.print(name, adapter, new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
          call.resolve();
        }} catch (Exception e) {{
          call.reject(e.getMessage());
        }}
      }}
    }});
  }}
}}
''')

# 3) Version + 4) feste Debug-Signatur
gr = AND / 'app/build.gradle'
g = read(gr)
ver = re.search(r"APP_VERSION\s*=\s*'([^']*)'", read(ROOT / 'src/app/core/version.ts'))
name = (ver.group(1) if ver else '3.0').replace('"', '')
code = int(os.environ.get('GITHUB_RUN_NUMBER') or time.time() // 60)   # steigt mit jedem Build
g = re.sub(r'versionCode\s+\d+', f'versionCode {code}', g, count=1)
g = re.sub(r'versionName\s+"[^"]*"', f'versionName "{name}"', g, count=1)
ks = ROOT / 'scripts/debug.keystore'
if ks.exists() and 'kdt-debug-signing' not in g:
    g = re.sub(r'^android \{', '''android {
    // kdt-debug-signing: feste Signatur, sonst lässt sich ein neuer Build nicht über den alten installieren
    signingConfigs {
        debug {
            storeFile file('../../scripts/debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }''', g, count=1, flags=re.M)
write(gr, g)

# 5) Startbild einfarbig, Leisten von Anfang an dunkel
res = AND / 'app/src/main/res'
(res / 'values').mkdir(parents=True, exist_ok=True)
write(res / 'values/kdt_colors.xml', f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="kdt_bg">{BG}</color>\n</resources>\n')
st = res / 'values/styles.xml'
if st.exists():
    x = read(st).replace('@drawable/splash', '@color/kdt_bg')
    x = re.sub(r'(<style name="AppTheme\.NoActionBar"[^>]*>)', r'\1\n        <item name="android:statusBarColor">@color/kdt_bg</item>\n        <item name="android:navigationBarColor">@color/kdt_bg</item>', x, count=1)
    write(st, x)

# 6) Symbole
try:
    from PIL import Image
    icons = ROOT / 'public/icons'
    legacy, fg = Image.open(icons / 'icon-512.png').convert('RGBA'), Image.open(icons / 'icon-maskable-512.png').convert('RGBA')
    for dens, px, fpx in (('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)):
        d = res / f'mipmap-{dens}'
        if not d.is_dir(): continue
        legacy.resize((px, px), Image.LANCZOS).save(d / 'ic_launcher.png')
        legacy.resize((px, px), Image.LANCZOS).save(d / 'ic_launcher_round.png')
        fg.resize((fpx, fpx), Image.LANCZOS).save(d / 'ic_launcher_foreground.png')
    bgx = res / 'values/ic_launcher_background.xml'
    if bgx.exists(): write(bgx, re.sub(r'#[0-9A-Fa-f]{6,8}', BG, read(bgx)))
except Exception as e:  # noqa: BLE001
    print(f'prepare-android: Icons übersprungen ({e})')

print(f'prepare-android: fertig – {app_id}, Version {name} ({code})')
