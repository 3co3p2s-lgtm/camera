package com.ppossha.cam;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.*;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 뽀샤캠 웹 화면을 열고, 웹에서 못 받는 음량 키·갤러리 저장·공유만 맡는다. */
public class MainActivity extends Activity {
  static final String HOST = "3co3p2s-lgtm.github.io", HOME = "https://" + HOST + "/camera/";
  WebView web;
  ValueCallback<Uri[]> picking;
  Uri shot;
  GeolocationPermissions.Callback geo;
  String geoFrom;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // 삼각대에 두고 찍을 때 꺼지지 않게
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false); s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "PposhaApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        if (r.getUrl().toString().startsWith(HOME)) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (ActivityNotFoundException e) { }
        return true;   // 앱 안에서는 뽀샤캠 주소만 연다
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#000;color:#fff;font:18px sans-serif;text-align:center;padding:40vh 20px 0'>인터넷 연결을 확인해 주세요<br><br><a style='color:#ff6f91;font-weight:700' href='" + HOME + "'>다시 열기</a>", "text/html", "utf-8", null);
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public void onPermissionRequest(PermissionRequest r) {
        List<String> ok = new ArrayList<>();
        if (HOST.equals(r.getOrigin().getHost())) for (String x : r.getResources()) {
          if (x.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE) && has(Manifest.permission.CAMERA)) ok.add(x);
          if (x.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE) && has(Manifest.permission.RECORD_AUDIO)) ok.add(x);
        }
        if (ok.isEmpty()) r.deny(); else r.grant(ok.toArray(new String[0]));
      }
      @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
        if (!HOST.equals(Uri.parse(origin).getHost())) { cb.invoke(origin, false, false); return; }
        if (located()) { cb.invoke(origin, true, false); return; }
        geo = cb; geoFrom = origin; requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 2);
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = cb; shot = null;
        Intent i = p.createIntent();
        if (p.isCaptureEnabled()) {
          shot = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values("ppossha_doc_" + System.currentTimeMillis() + ".jpg", "image/jpeg"));
          i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, shot).addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        }
        try { startActivityForResult(i, 1); } catch (ActivityNotFoundException e) { picking = null; return false; }
        return true;
      }
    });
    setContentView(web);
    web.setFocusableInTouchMode(true); web.requestFocus();   // 포커스가 없으면 첫 Enter를 안드로이드가 삼킴
    if (has(Manifest.permission.CAMERA) && has(Manifest.permission.RECORD_AUDIO)) start();
    else requestPermissions(new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, 1);
  }

  boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
  boolean located() { return has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION); }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
    if (c == 1) start(); else if (geo != null) { geo.invoke(geoFrom, located(), false); geo = null; }
  }

  void start() { web.loadUrl(HOME); link(getIntent()); }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); link(i); }

  /** 크롬에 있는 캘린더 주소를 받아 이 앱에도 연결. 다른 곳에서 몰래 바꾸지 못하게 꼭 물어본다 */
  void link(Intent i) {
    Uri d = i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : i.getData();
    if (d == null || !"ppossha".equals(d.getScheme())) return;
    setIntent(new Intent());   // 화면이 다시 만들어져도 또 묻지 않게
    String s = d.getQueryParameter("s");
    if (s == null || !s.matches("https://script\\.google\\.com/[\\w./-]+/exec")) return;
    new AlertDialog.Builder(this).setTitle("💕 캘린더 연결").setMessage("우리 캘린더를 이 앱에 연결할까요?\n직접 누른 것이 아니면 취소해 주세요.")
      .setNegativeButton("취소", null)
      .setPositiveButton("연결", (x, y) -> web.loadUrl(HOME + "couple/?c=" + System.currentTimeMillis() + "#s=" + Uri.encode(s))).show();
  }

  @Override protected void onActivityResult(int c, int result, Intent data) {
    if (picking == null) return;
    Uri[] u = shot != null ? (result == RESULT_OK ? new Uri[]{shot} : null) : WebChromeClient.FileChooserParams.parseResult(result, data);
    if (shot != null && u == null) getContentResolver().delete(shot, null, null);
    picking.onReceiveValue(u); picking = null; shot = null;
  }

  boolean atHome() { String u = web.getUrl(); return u != null && u.startsWith("https://") && "/camera/".equals(Uri.parse(u).getPath()); }

  /** 블루투스 리모컨과 폰 옆 음량 버튼 = 셔터 (카메라 화면에서만, 음량은 바뀌지 않음). Enter를 보내는 리모컨도 받음 */
  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    int k = e.getKeyCode();
    if ((k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_DOWN || k == KeyEvent.KEYCODE_CAMERA || k == KeyEvent.KEYCODE_HEADSETHOOK || k == KeyEvent.KEYCODE_ENTER) && atHome()) {
      if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0)
        web.evaluateJavascript("(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'" + (k == KeyEvent.KEYCODE_ENTER ? "Enter" : "AudioVolumeUp") + "',bubbles:true,cancelable:true}))", null);
      return true;
    }
    return super.dispatchKeyEvent(e);
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("!!(window.appBack&&window.appBack())", v -> {
      if ("true".equals(v)) return;
      if (atHome() || web.getUrl() == null || !web.getUrl().startsWith("https")) finish(); else web.loadUrl(HOME);
    });
  }

  @Override protected void onPause() { web.onPause(); super.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); web.requestFocus(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

  static ContentValues values(String name, String mime) {
    ContentValues v = new ContentValues();
    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name); v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
    String dir = mime.startsWith("image/") ? Environment.DIRECTORY_PICTURES : mime.startsWith("video/") ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_DOWNLOADS;
    v.put(MediaStore.MediaColumns.RELATIVE_PATH, dir + "/뽀샤캠");
    return v;
  }

  class Bridge {
    class Item { Uri uri; OutputStream out; String mime; }
    final Map<Integer, Item> items = new HashMap<>();
    int next = 1;

    @JavascriptInterface public synchronized int begin(String name, String mime) {
      try {
        Item t = new Item(); t.mime = mime == null || mime.isEmpty() ? "application/octet-stream" : mime.split(";")[0];
        Uri to = t.mime.startsWith("image/") ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : t.mime.startsWith("video/") ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        ContentValues v = values(name.replaceAll("[\\\\/:*?\"<>|]", "_"), t.mime); v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        t.uri = getContentResolver().insert(to, v); t.out = getContentResolver().openOutputStream(t.uri);
        items.put(next, t); return next++;
      } catch (Exception e) { return -1; }
    }
    @JavascriptInterface public synchronized boolean append(int id, String b64) {
      Item t = items.get(id); if (t == null) return false;
      try { t.out.write(Base64.decode(b64, Base64.DEFAULT)); return true; }
      catch (Exception e) { items.remove(id); try { t.out.close(); } catch (Exception x) { } getContentResolver().delete(t.uri, null, null); return false; }
    }
    @JavascriptInterface public synchronized boolean finish(int id, boolean share) {
      Item t = items.remove(id); if (t == null) return false;
      try {
        t.out.close(); ContentValues v = new ContentValues(); v.put(MediaStore.MediaColumns.IS_PENDING, 0);
        getContentResolver().update(t.uri, v, null, null);
      } catch (Exception e) { return false; }
      if (share) runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType(t.mime).putExtra(Intent.EXTRA_STREAM, t.uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "공유")));
      return true;
    }
  }
}
