#pragma once
#import "Platform.h"
void sendMedia(int code){
 for(int up=0;up<=1;up++){
  int phase=up?0xB00:0xA00;
  NSEvent *e=[NSEvent otherEventWithType:NSEventTypeSystemDefined location:pt(0,0)
     modifierFlags:phase timestamp:0 windowNumber:0 context:nil subtype:8 data1:(code<<16)|phase data2:-1];
  if(e&&e.CGEvent)CGEventPost(kCGHIDEventTap,e.CGEvent);
 }
}
static IOPMAssertionID wakeToken;
void stopAwake(void){if(wakeToken){IOPMAssertionRelease(wakeToken);wakeToken=0;}}
BOOL beginAwake(void){
 stopAwake();
 return IOPMAssertionCreateWithName((__bridge CFStringRef)@"PreventUserIdleDisplaySleep",255,
    (__bridge CFStringRef)@"GlideNotch · 45 minute presentation", &wakeToken)==0;
}
static BOOL getAX(AXUIElementRef w,NSString *key,AXValueType type,void *out){
 CFTypeRef v=NULL;AXError err=AXUIElementCopyAttributeValue(w,(__bridge CFStringRef)key,&v);
 if(err||!v)return NO;
 BOOL ok=CFGetTypeID(v)==AXValueGetTypeID()&&AXValueGetValue((AXValueRef)v,type,out);CFRelease(v);return ok;
}
static BOOL putAX(AXUIElementRef w,NSString *key,AXValueType type,void *value){
 AXValueRef v=AXValueCreate(type,value);if(!v)return NO;
 BOOL ok=AXUIElementSetAttributeValue(w,(__bridge CFStringRef)key,v)==0;CFRelease(v);return ok;
}
BOOL tileFrontWindow(NSString *mode){
 static AXUIElementRef saved;static NSRect old;
 NSRunningApplication *front=[NSWorkspace sharedWorkspace].frontmostApplication;
 if(!front)return NO;
 AXUIElementRef app=AXUIElementCreateApplication(front.processIdentifier);if(!app)return NO;
 CFTypeRef w=NULL;AXUIElementCopyAttributeValue(app,(__bridge CFStringRef)@"AXFocusedWindow",&w);CFRelease(app);
 if(!w)return NO;
 AXUIElementRef win=(AXUIElementRef)w;
 NSRect now={0};BOOL ok=getAX(win,@"AXPosition",kAXValueCGPointType,&now.origin)&&getAX(win,@"AXSize",kAXValueCGSizeType,&now.size);
 if(!ok){CFRelease(w);return NO;}
 NSArray *screens=[NSScreen screens]; NSScreen *main=screens.firstObject;
 double height=main.frame.size.height; NSRect r=main.visibleFrame;double overlap=-1;
 for(NSUInteger i=0;i<screens.count;i++){
  NSScreen *s=screens[i];NSRect a=s.frame; a.origin.y=height-a.origin.y-a.size.height;
  double dx=fmin(a.origin.x+a.size.width,now.origin.x+now.size.width)-fmax(a.origin.x,now.origin.x);
  double dy=fmin(a.origin.y+a.size.height,now.origin.y+now.size.height)-fmax(a.origin.y,now.origin.y);
  double area=fmax(0,dx)*fmax(0,dy);if(area>overlap){r=s.visibleFrame;overlap=area;}
 }
 r.origin.y=height-r.origin.y-r.size.height;
 if(eq(mode,@"restore")){
  if(!saved||!CFEqual(saved,w)){CFRelease(w);return NO;}r=old;
 }else{
  if(!saved||!CFEqual(saved,w)){if(saved)CFRelease(saved);saved=(AXUIElementRef)CFRetain(w);old=now;}
  if(eq(mode,@"left")||eq(mode,@"right")){
   r.size.width=floor(r.size.width*.5);if(eq(mode,@"right"))r.origin.x+=r.size.width;
  }else if(eq(mode,@"center")){
   NSSize size={fmin(now.size.width,r.size.width*.85),fmin(now.size.height,r.size.height*.90)};
   r.origin.x+=floor((r.size.width-size.width)/2);r.origin.y+=floor((r.size.height-size.height)/2);r.size=size;
  }
 }
 putAX(win,@"AXSize",kAXValueCGSizeType,&r.size);
 BOOL moved=putAX(win,@"AXPosition",kAXValueCGPointType,&r.origin);
 BOOL sized=putAX(win,@"AXSize",kAXValueCGSizeType,&r.size);
 if(eq(mode,@"restore")&&moved&&sized){CFRelease(saved);saved=NULL;}
 CFRelease(w);return moved&&sized;
}
