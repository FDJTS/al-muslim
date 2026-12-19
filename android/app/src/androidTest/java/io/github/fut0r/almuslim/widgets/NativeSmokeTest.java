package io.github.fut0r.almuslim.widgets;

import static org.junit.Assert.*;

import android.app.Instrumentation;
import android.graphics.Bitmap;
import android.os.SystemClock;
import android.view.View;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import io.github.fut0r.almuslim.MainActivity;
import io.github.fut0r.almuslim.R;
import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Run on a fresh emulator only. Images are captured from the Android display. */
@RunWith(AndroidJUnit4.class)
public class NativeSmokeTest {
    private final Instrumentation instrumentation = InstrumentationRegistry.getInstrumentation();

    private String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        scenario.onActivity(activity -> activity.getBridge().getWebView().evaluateJavascript(script, result::complete));
        return result.get(5, TimeUnit.SECONDS);
    }

    private void await(ActivityScenario<MainActivity> scenario, String condition) throws Exception {
        long deadline = SystemClock.elapsedRealtime() + 20000;
        while (SystemClock.elapsedRealtime() < deadline) {
            if ("true".equals(evaluate(scenario, "Boolean(" + condition + ")"))) return;
            SystemClock.sleep(200);
        }
        fail("Timed out waiting for " + condition);
    }

    private void capture(ActivityScenario<MainActivity> scenario, String name) throws Exception {
        // DOM queries can succeed while the compositor still displays the previous page.
        await(scenario, "document.fonts.status === 'loaded' && Array.from(document.images).every(i => i.complete || i.loading === 'lazy')");
        CompletableFuture<Boolean> painted = new CompletableFuture<>();
        scenario.onActivity(activity -> {
            WebView webView = activity.getBridge().getWebView();
            webView.postVisualStateCallback(1, new WebView.VisualStateCallback() {
                @Override public void onComplete(long id) {
                    webView.invalidate();
                    webView.postOnAnimation(() -> webView.postOnAnimation(() -> painted.complete(true)));
                }
            });
        });
        painted.get(15, TimeUnit.SECONDS);
        instrumentation.waitForIdleSync();
        // Allow the emulator display to present the rendered surface over software graphics.
        SystemClock.sleep(2200);
        Bitmap screen = instrumentation.getUiAutomation().takeScreenshot();
        assertNotNull(screen);
        File directory = new File(instrumentation.getTargetContext().getFilesDir(), "screenshots");
        assertTrue(directory.isDirectory() || directory.mkdirs());
        try (FileOutputStream out = new FileOutputStream(new File(directory, name + ".png"))) {
            assertTrue(screen.compress(Bitmap.CompressFormat.PNG, 100, out));
        } finally {
            screen.recycle();
        }
    }

    @Test public void launchWithCityAndInflateActualRemoteViews() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            await(scenario, "document.querySelector('#root button')");
            assertEquals("true", evaluate(scenario, "localStorage.getItem('al-muslim:location') === null"));
            // Select a public city from the same offline gazetteer as the city picker.
            evaluate(scenario, """
                fetch('./data/cities.json').then(r => r.json()).then(data => {
                  const [name,countryCode,latitude,longitude,zone,nameAr] =
                    data.cities.find(c => c[0] === 'Cairo' && c[1] === 'EG');
                  localStorage.setItem('al-muslim:location', JSON.stringify({
                    name, nameAr, countryCode, latitude, longitude, timeZone: data.timeZones[zone],
                    updatedAt: Date.now(), source: 'city'
                  }));
                  localStorage.setItem('al-muslim:settings', JSON.stringify({language:'ar',theme:'light',onboarded:true}));
                  location.reload();
                });
                """);
            await(scenario, "document.documentElement.dir==='rtl' && document.body.innerText.includes('القاهرة') && document.querySelector('time')");
            capture(scenario, "home");
            long deadline = SystemClock.elapsedRealtime() + 10000;
            while (SystemClock.elapsedRealtime() < deadline) {
                WidgetData current = WidgetData.parse(WidgetStore.load(instrumentation.getTargetContext()));
                if (current != null && current.nextPrayer(System.currentTimeMillis()) != null) break;
                SystemClock.sleep(200);
            }
            scenario.onActivity(activity -> {
                WidgetData data = WidgetData.parse(WidgetStore.load(activity));
                long now = System.currentTimeMillis();
                assertNotNull(data);
                assertTrue(data.rtl);
                assertEquals("light", data.theme);
                assertNotNull(data.nextPrayer(now));
                for (int height : new int[] {48, 128, 250}) {
                    FrameLayout host = new FrameLayout(activity);
                    View next = WidgetRenderer.nextPrayerViews(activity, data, now, height).apply(activity, host);
                    assertEquals(data.nextPrayer(now).name, ((TextView) next.findViewById(R.id.widget_prayer_name)).getText());
                    assertEquals(View.LAYOUT_DIRECTION_RTL, next.getLayoutDirection());
                    assertEquals(height < 105 ? View.GONE : View.VISIBLE, next.findViewById(R.id.widget_details).getVisibility());
                    assertEquals(activity.getColor(R.color.widget_light_primary),
                        ((TextView) next.findViewById(R.id.widget_prayer_name)).getCurrentTextColor());
                    View times = WidgetRenderer.prayerTimesViews(activity, data, now, height).apply(activity, host);
                    assertEquals(data.today(now).prayers.get(0).time, ((TextView) times.findViewById(R.id.widget_time_0)).getText().toString());
                    assertEquals(height < 170 ? View.GONE : View.VISIBLE, times.findViewById(R.id.widget_second_header).getVisibility());
                }
                data.rtl = false;
                data.theme = "dark";
                data.clay = true;
                View dark = WidgetRenderer.nextPrayerViews(activity, data, now, 128).apply(activity, new FrameLayout(activity));
                assertEquals(View.LAYOUT_DIRECTION_LTR, dark.getLayoutDirection());
                assertEquals(activity.getColor(R.color.widget_clay_dark_primary),
                    ((TextView) dark.findViewById(R.id.widget_prayer_name)).getCurrentTextColor());
            });
            evaluate(scenario, "location.hash='/quran/1'");
            await(scenario, "document.body.innerText.normalize('NFD').replace(/\\p{M}/gu,'').replace(/ٱ/g,'ا').includes('الحمد')");
            capture(scenario, "quran");
            evaluate(scenario, "location.hash='/qiblah'");
            await(scenario, "document.body.innerText.includes('°')");
            capture(scenario, "qiblah");
        }
    }
}
