package com.xianming.schedule;
import android.content.Context;
import android.content.SharedPreferences;

/**
 * Runtime AI settings.
 *
 * BuildConfig keeps the gateway URL/token that were baked in at build time, so an
 * existing install keeps working without touching the settings screen. Anything
 * saved here overrides it, which is what lets the app move to a new backend
 * without rebuilding the APK.
 */
final class GatewayPrefs {
 private static final String FILE="ai_settings";
 private static final String K_API="api_key";
 private static final String K_URL="gateway_url";
 private static final String K_TOKEN="gateway_token";

 private static SharedPreferences sp(Context context){
  return context.getSharedPreferences(FILE,Context.MODE_PRIVATE);
 }

 static String apiKey(Context context){return clean(sp(context).getString(K_API,""));}
 static void setApiKey(Context context,String value){sp(context).edit().putString(K_API,clean(value)).apply();}

 /**
  * Only an address the user saved counts.
  *
  * BuildConfig.AI_GATEWAY_URL is intentionally not used as a fallback here: the
  * URL baked into this build points at a host that is unreachable from mainland
  * China, so treating it as "configured" would replace a clear "add your key"
  * message with an unexplained timeout. A future official build can flip this
  * back once it ships a reachable endpoint.
  */
 static String gatewayUrl(Context context){return clean(sp(context).getString(K_URL,""));}
 static void setGatewayUrl(Context context,String value){sp(context).edit().putString(K_URL,clean(value)).apply();}

 static String gatewayToken(Context context){return clean(sp(context).getString(K_TOKEN,""));}
 static void setGatewayToken(Context context,String value){sp(context).edit().putString(K_TOKEN,clean(value)).apply();}

 /** A provider key typed by the user; this is the path that works without any gateway. */
 static boolean directReady(Context context){return apiKey(context).length()>=16;}
 /** A self-hosted gateway. Plain HTTP is allowed so a LAN address can be used while testing. */
 static boolean gatewayReady(Context context){
  String url=gatewayUrl(context);
  return (url.startsWith("https://")||url.startsWith("http://"))&&gatewayToken(context).length()>=8;
 }
 static boolean ready(Context context){return directReady(context)||gatewayReady(context);}

 static String mode(Context context){
  if(directReady(context))return "direct";
  if(gatewayReady(context))return "gateway";
  return "none";
 }

 private static String clean(String value){return value==null?"":value.trim();}
}
