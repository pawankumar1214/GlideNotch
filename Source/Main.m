// GlideNotch for Apple silicon. The local renderer is the only bridge client.
#import "Controls.h"

static NSString *asJSON(id v){
 NSData *data=[NSJSONSerialization dataWithJSONObject:v options:0 error:NULL];
 return data?[[NSString alloc]initWithData:data encoding:NSUTF8StringEncoding]:@"{}";
}
static NSDictionary *parsePrefs(NSString *s){
 if(!s.length)return nil;
 id v=[NSJSONSerialization JSONObjectWithData:[s dataUsingEncoding:NSUTF8StringEncoding] options:0 error:NULL];
 return [v isKindOfClass:[NSDictionary class]]?v:nil;
}
static NSString *batteryLabel(void){
 NSString *result=@"";
 CFTypeRef raw=IOPSCopyPowerSourcesInfo();if(!raw)return result;
 CFArrayRef list=IOPSCopyPowerSourcesList(raw);
 if(list){
  NSArray *items=(__bridge NSArray*)list;
  for(NSUInteger i=0;i<items.count;i++){
   NSDictionary *info=(__bridge NSDictionary*)IOPSGetPowerSourceDescription(raw,(__bridge CFTypeRef)items[i]);
   double m=[info[@"Max Capacity"] doubleValue],n=[info[@"Current Capacity"] doubleValue];
   if(m>0&&info[@"Current Capacity"]){result=fmt(@"%@%.0f%%",[info[@"Is Charging"] boolValue]?@"⚡︎":@"",100*n/m);break;}
  }
  CFRelease(list);
 }
 CFRelease(raw);return result;
}
static NSString *readImage(NSData *d,BOOL scan,NSString **failure){
 if(!scan){
  NSBitmapImageRep *image=(NSBitmapImageRep*)[NSBitmapImageRep imageRepWithData:d];
  if(!image){
   NSImage *original=[[NSImage alloc]initWithData:d];NSData *tiff=original.TIFFRepresentation;
   if(tiff)image=(NSBitmapImageRep*)[NSBitmapImageRep imageRepWithData:tiff];
  }
  if(!image||image.pixelsHigh*image.pixelsWide>48000000){*failure=@"This image is too large or unsupported.";return nil;}
  NSData *png=[image representationUsingType:4 properties:@{}];
  if(!png)*failure=@"The Mac could not convert this image.";
  return [png base64EncodedStringWithOptions:0];
 }
 VNImageRequestHandler *handler=[[VNImageRequestHandler alloc]initWithData:d options:@{}];
 VNRecognizeTextRequest *request=[VNRecognizeTextRequest new];
 request.recognitionLevel=0;
 request.usesLanguageCorrection=YES;
 request.automaticallyDetectsLanguage=YES;
 NSError *err=nil;
 if(![handler performRequests:@[request] error:&err]){*failure=err.localizedDescription?:@"Text recognition failed.";return nil;}
 NSMutableArray *lines=[NSMutableArray array];
 NSArray *items=request.results;
 for(NSUInteger i=0;i<items.count;i++){
  VNRecognizedTextObservation *entry=items[i];VNRecognizedText *text=[entry topCandidates:1].firstObject;
  if(text.string.length)[lines addObject:text.string];
 }
 return [lines componentsJoinedByString:@"\n"];
}
static NSString *launchGroup(NSString *key){
 NSWorkspace *ws=NSWorkspace.sharedWorkspace;
 if(eq(key,@"downloads")){
  return [ws openURL:[NSURL fileURLWithPath:[NSHomeDirectory() stringByAppendingPathComponent:@"Downloads"]]]?@"":@"Could not open Downloads.";
 }
 NSDictionary *options=@{@"office":@[@"com.microsoft.Excel",@"com.microsoft.Outlook",@"com.microsoft.teams2"],
   @"code":@[@"com.microsoft.VSCode",@"com.brave.Browser"],@"work":@[@"com.apple.finder",@"com.apple.Notes",@"com.apple.iCal"],
   @"calculator":@[@"com.apple.calculator"],@"shortcuts":@[@"com.apple.shortcuts"],@"capture":@[@"com.apple.screenshot.launcher"],@"glidepad":@[@"local.glidepad.mac"],@"preview":@[@"com.apple.Preview"]};
 NSArray *ids=options[key];int count=0;
 for(NSUInteger i=0;i<ids.count;i++){
  NSURL *url=[ws URLForApplicationWithBundleIdentifier:ids[i]];
  if(url&&[ws openURL:url])count++;
 }
 if(!count)return @"No matching app found. Check the installed apps.";
 return count==(int)ids.count?@"":fmt(@"Opened %d of %d apps. Check the remaining installations.",count,(int)ids.count);
}

@interface GlassPanel:NSPanel @end
@implementation GlassPanel
-(BOOL)canBecomeKeyWindow{return YES;}
-(BOOL)canBecomeMainWindow{return NO;}
@end

@interface GlideNotch:NSObject<NSApplicationDelegate,WKScriptMessageHandler,WKUIDelegate>
@property(strong) GlassPanel *panel;
@property(strong) NSStatusItem *status;
@property(strong) WKWebView *web;
@property(strong) NSURL *page;
@property(strong) NSMutableArray *temporaryShares;
@property(strong) NSSharingService *sharing;
@property BOOL compact,hover,waitForExit,booted,dialogOpen,hidden;
@property double entered,wakeUntil,lastPoll,screenWidth,screenHeight;
@end

@implementation GlideNotch
-(void)send:(NSDictionary*)object{
 if(self.booted)[self.web evaluateJavaScript:fmt(@"window.fromMac(%@)",asJSON(object)) completionHandler:nil];
}
-(void)reply:(NSNumber*)token value:(id)v error:(NSString*)error{
 NSString *code=fmt(@"window.bridgeReply(%@)",asJSON(@{@"id":token,@"result":v?:@"",@"error":error?:@""}));
 [self.web evaluateJavaScript:code completionHandler:nil];
}
-(void)position{
 NSScreen *screen=NSScreen.screens.firstObject;if(!screen)return;
 NSRect f=screen.frame;
 self.screenWidth=f.size.width;self.screenHeight=f.size.height;
 double gap=fmax(screen.safeAreaInsets.top,25);
 double width=self.compact?215:fmin(704,f.size.width-12);
 double height=self.compact?36:fmin(593,f.size.height-gap-54);
 [self.panel setFrame:rect(f.origin.x+floor((f.size.width-width)/2),f.origin.y+f.size.height-gap-height,width,height) display:YES];
 self.panel.contentView.layer.cornerRadius=self.compact?15:25;
}
-(void)fold:(BOOL)b focus:(BOOL)focus{
 if(self.dialogOpen)return;
 self.compact=b;self.waitForExit=b;self.entered=0;self.hidden=NO;
 [self send:@{@"kind":@"compact",@"value":@(b)}];[self position];
 if(focus){[self.panel makeKeyAndOrderFront:nil];[self.panel makeFirstResponder:self.web];}
 else [self.panel orderFrontRegardless];
}
-(void)show:(id)sender{[self fold:NO focus:YES];}
-(void)minimize:(id)sender{[self fold:YES focus:NO];}
-(void)hide:(id)sender{if(!self.dialogOpen){self.hidden=YES;[self.panel orderOut:nil];}}
-(void)find:(id)sender{[self fold:NO focus:YES];[self send:@{@"kind":@"search"}];}
-(void)quit:(id)sender{[NSApplication.sharedApplication terminate:nil];}
-(BOOL)applicationShouldHandleReopen:(NSApplication*)app hasVisibleWindows:(BOOL)flag{[self show:nil];return YES;}
-(void)makeMenu{
 self.status=[NSStatusBar.systemStatusBar statusItemWithLength:NSVariableStatusItemLength];
 NSImage *symbol=[NSImage imageWithSystemSymbolName:@"rectangle.topthird.inset.filled" accessibilityDescription:@"GlideNotch"];
 if(symbol){symbol.template=YES;self.status.button.image=symbol;}else self.status.button.title=@"GN";
 self.status.button.toolTip=@"GlideNotch";
 NSMenu *menu=[[NSMenu alloc]initWithTitle:@"GlideNotch"];
 NSString *labels[]={@"Open GlideNotch",@"Find command…",@"Collapse to notch",@"Hide until reopened",@"Quit GlideNotch"};
 SEL actions[]={@selector(show:),@selector(find:),@selector(minimize:),@selector(hide:),@selector(quit:)};
 for(int i=0;i<5;i++){
  if(i==4)[menu addItem:NSMenuItem.separatorItem];
  NSMenuItem *item=[[NSMenuItem alloc]initWithTitle:labels[i] action:actions[i] keyEquivalent:i==4?@"q":@""];
  item.target=self;[menu addItem:item];
 }
 self.status.menu=menu;
 NSMenu *bar=[NSMenu new],*edit=[[NSMenu alloc]initWithTitle:@"Edit"];
 NSMenuItem *e=[[NSMenuItem alloc]initWithTitle:@"Edit" action:NULL keyEquivalent:@""];
 [bar addItem:e];e.submenu=edit;
 [edit addItemWithTitle:@"Undo" action:@selector(undo:) keyEquivalent:@"z"];
 [edit addItemWithTitle:@"Cut" action:@selector(cut:) keyEquivalent:@"x"];
 [edit addItemWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"];
 [edit addItemWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"];
 [edit addItemWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"];
 NSApplication.sharedApplication.mainMenu=bar;
}
-(NSDictionary*)state{
 NSDictionary *disk=[NSFileManager.defaultManager attributesOfFileSystemForPath:NSHomeDirectory() error:NULL];
 double freeBytes=[disk[NSFileSystemFreeSize] doubleValue];
 return @{@"kind":@"state",@"awake":@(wakeToken!=0),@"battery":batteryLabel(),@"free":freeBytes>0?fmt(@"%.1f GB free",freeBytes/1e9):@""};
}
-(void)tick:(id)sender{
 const double now=seconds();
 if(wakeToken&&wallSeconds()>=self.wakeUntil){stopAwake();self.lastPoll=0;}
 if(now-self.lastPoll>45){self.lastPoll=now;[self send:[self state]];}
 if(self.hidden||self.dialogOpen)return;
 NSScreen *screen=NSScreen.screens.firstObject;NSRect r=screen.frame;
 if(self.screenWidth!=r.size.width||self.screenHeight!=r.size.height)[self position];
 if(!self.compact||!self.hover||!self.booted)return;
 NSPoint p=NSEvent.mouseLocation;
 double y=r.origin.y+r.size.height-p.y;
 BOOL over=fabs(p.x-r.origin.x-r.size.width/2)<=108&&y>=0&&y<=fmax(25,screen.safeAreaInsets.top)+36;
 if(!over){self.waitForExit=NO;self.entered=0;return;}
 if(self.waitForExit)return;
 if(!self.entered)self.entered=now;
 if(now-self.entered>.18)[self fold:NO focus:NO];
}
-(void)webView:(WKWebView*)wv runOpenPanelWithParameters:(WKOpenPanelParameters*)parameters initiatedByFrame:(WKFrameInfo*)frame completionHandler:(void (^)(NSArray *))done{
 if(wv!=self.web||!frame.isMainFrame||!eq(wv.URL.path,self.page.path)||self.dialogOpen){done(nil);return;}
 NSOpenPanel *p=NSOpenPanel.openPanel;p.canChooseFiles=YES;p.canChooseDirectories=NO;p.allowsMultipleSelection=YES;
 self.dialogOpen=YES;
 [p beginSheetModalForWindow:self.panel completionHandler:^(NSModalResponse answer){
  self.dialogOpen=NO;done(answer==NSModalResponseOK?p.URLs:nil);
 }];
}
-(void)save:(NSData*)data name:(NSString*)name token:(NSNumber*)token share:(BOOL)share{
 if(self.dialogOpen){[self reply:token value:nil error:@"Finish the open dialog first."];return;}
 if(share){
  NSFileManager *fm=NSFileManager.defaultManager;
  NSURL *dir=[fm.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString];
  NSURL *out=[dir URLByAppendingPathComponent:name];
  NSError *e=nil;
  if(![fm createDirectoryAtURL:dir withIntermediateDirectories:NO attributes:nil error:&e]){
    [self reply:token value:nil error:e.localizedDescription?:@"Could not prepare the file."];return;
  }
  [self.temporaryShares addObject:dir];
  if(![data writeToURL:out options:1 error:&e]){[self reply:token value:nil error:e.localizedDescription?:@"Failed to prepare the copy."];return;}
  self.sharing=[NSSharingService sharingServiceNamed:NSSharingServiceNameSendViaAirDrop];
  if(![self.sharing canPerformWithItems:@[out]]){[self reply:token value:nil error:@"AirDrop is unavailable. Save the file and share it in Finder."];return;}
  [self.sharing performWithItems:@[out]];[self reply:token value:@YES error:nil];return;
 }
 NSSavePanel *save=NSSavePanel.savePanel;save.nameFieldStringValue=name;self.dialogOpen=YES;
 [save beginSheetModalForWindow:self.panel completionHandler:^(NSModalResponse answer){
  self.dialogOpen=NO;NSError *e=nil;
  BOOL ok=answer==NSModalResponseOK&&[data writeToURL:save.URL options:1 error:&e];
  [self reply:token value:@(ok) error:e.localizedDescription];
 }];
}

-(void)userContentController:(WKUserContentController*)c didReceiveScriptMessage:(WKScriptMessage*)m{
 if(m.webView!=self.web||!m.frameInfo.isMainFrame||!self.web.URL.isFileURL||!eq(self.web.URL.path,self.page.path)||![m.body isKindOfClass:[NSDictionary class]])return;
 NSDictionary *info=m.body;
 NSString *cmd=info[@"cmd"],*key=info[@"key"];
 NSNumber *token=info[@"id"];
 if(![cmd isKindOfClass:[NSString class]]||![token isKindOfClass:[NSNumber class]])return;
 if(![key isKindOfClass:[NSString class]])key=@"";
 NSUserDefaults *prefs=NSUserDefaults.standardUserDefaults;
 id result=@"";NSString *why=nil;
 if(eq(cmd,@"ready")){
  self.booted=YES;
  NSDictionary *state=[self state];
  result=@{@"json":[prefs stringForKey:@"personal"]?:@"{}",@"battery":state[@"battery"],@"free":state[@"free"],@"awake":state[@"awake"]};
 }else if(eq(cmd,@"prefs")){
  NSString *json=info[@"json"];
  NSDictionary *object=[json isKindOfClass:[NSString class]]&&json.length<5000000?parsePrefs(json):nil;
  if(!object)why=@"Could not store these settings. Try fewer or smaller clips.";
  else{self.hover=[object[@"hover"] boolValue];[prefs setObject:json forKey:@"personal"];}
 }else if(eq(cmd,@"collapse"))[self minimize:nil];
 else if(eq(cmd,@"open"))[self show:nil];
 else if(eq(cmd,@"awake")){
  if(wakeToken)stopAwake();
  else if(beginAwake())self.wakeUntil=wallSeconds()+2700;
  else why=@"Could not prevent idle sleep.";
  result=[self state];
 }else if(eq(cmd,@"media")||eq(cmd,@"tile")){
  if(!AXIsProcessTrusted())why=@"Allow GlideNotch under Accessibility in System Settings for this control.";
  else if(eq(cmd,@"media")&&[@[@"0",@"1",@"7",@"16",@"17",@"18"] containsObject:key])sendMedia(atoi(key.UTF8String));
  else if(eq(cmd,@"tile")&&[@[@"left",@"right",@"center",@"max",@"restore"] containsObject:key]){
   if(!tileFrontWindow(key))why=@"Select a resizable window first. Restore works on the last window you moved.";
  }
 }else if(eq(cmd,@"access")){
  [NSWorkspace.sharedWorkspace openURL:[NSURL URLWithString:@"x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"]];
 }else if(eq(cmd,@"launch"))result=launchGroup(key);
 else if(eq(cmd,@"url")){
  NSString *s=info[@"url"];NSURL *u=[s isKindOfClass:[NSString class]]?[NSURL URLWithString:s]:nil;
  if(!eq(u.scheme,@"https")||!u.host.length||u.user||u.password||![NSWorkspace.sharedWorkspace openURL:u])why=@"Cannot open this HTTPS link.";
 }else if(eq(cmd,@"copy")){
  NSString *s=info[@"text"];
  if([s isKindOfClass:[NSString class]]&&s.length){
   NSPasteboard *pb=NSPasteboard.generalPasteboard;[pb clearContents];
   if(![pb setString:s forType:NSPasteboardTypeString])why=@"Clipboard unavailable.";
  }
 }else if(eq(cmd,@"save")||eq(cmd,@"share")||eq(cmd,@"image")||eq(cmd,@"ocr")){
  NSString *s=info[@"bytes"];
  NSData *data=([s isKindOfClass:[NSString class]]&&s.length<170000000)?[[NSData alloc]initWithBase64EncodedString:s options:0]:nil;
  if(!data.length)why=@"Empty or oversized input.";
  else if(eq(cmd,@"image")||eq(cmd,@"ocr")){
   BOOL scan=eq(cmd,@"ocr");
   dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_DEFAULT,0),^{
    @autoreleasepool{
     NSString *problem=nil,*out=readImage(data,scan,&problem);
     dispatch_async(dispatch_get_main_queue(),^{[self reply:token value:out error:problem];});
    }
   });
   return;
  }else{
   NSString *name=info[@"name"];name=[name isKindOfClass:[NSString class]]?name.lastPathComponent:nil;
   if(!name.length||[name hasPrefix:@"."]||eq(name,@"/"))why=@"Choose a regular filename.";
   else{[self save:data name:name token:token share:eq(cmd,@"share")];return;}
  }
 }else why=@"Unknown action.";
 [self reply:token value:result error:why];
}
-(void)applicationDidFinishLaunching:(NSNotification*)n{
 [self makeMenu];self.temporaryShares=[NSMutableArray array];
 NSDictionary *prefs=parsePrefs([NSUserDefaults.standardUserDefaults stringForKey:@"personal"]);
 self.hover=prefs[@"hover"]?[prefs[@"hover"] boolValue]:YES;
 self.panel=[[GlassPanel alloc]initWithContentRect:rect(0,0,704,593)
  styleMask:NSWindowStyleMaskBorderless|NSWindowStyleMaskNonactivatingPanel backing:NSBackingStoreBuffered defer:NO];
 self.panel.title=@"GlideNotch";self.panel.hidesOnDeactivate=NO;self.panel.releasedWhenClosed=NO;self.panel.level=25;
 self.panel.collectionBehavior=NSWindowCollectionBehaviorCanJoinAllSpaces|NSWindowCollectionBehaviorFullScreenAuxiliary|NSWindowCollectionBehaviorIgnoresCycle;
 self.panel.opaque=NO;self.panel.backgroundColor=NSColor.clearColor;self.panel.hasShadow=YES;
 NSVisualEffectView *glass=[[NSVisualEffectView alloc]initWithFrame:rect(0,0,704,593)];
 glass.material=13;glass.blendingMode=0;glass.state=1;glass.wantsLayer=YES;glass.layer.masksToBounds=YES;
 self.panel.contentView=glass;
 WKWebViewConfiguration *config=[WKWebViewConfiguration new];
 config.websiteDataStore=WKWebsiteDataStore.nonPersistentDataStore;
 [config.userContentController addScriptMessageHandler:self name:@"glideNotch"];
 self.web=[[WKWebView alloc]initWithFrame:glass.bounds configuration:config];
 self.web.UIDelegate=self;self.web.underPageBackgroundColor=NSColor.clearColor;self.web.autoresizingMask=18;
 [glass addSubview:self.web];
 NSURL *root=NSBundle.mainBundle.resourceURL;self.page=[root URLByAppendingPathComponent:@"index.html"];
 [self.web loadFileURL:self.page allowingReadAccessToURL:root];
 [self show:nil];
 [NSTimer scheduledTimerWithTimeInterval:0.15 target:self selector:@selector(tick:) userInfo:nil repeats:YES];
}
-(void)applicationWillTerminate:(NSNotification*)n{
 stopAwake();
 for(NSUInteger i=0;i<self.temporaryShares.count;i++){
  [NSFileManager.defaultManager removeItemAtURL:self.temporaryShares[i] error:NULL];
 }
}
@end
static GlideNotch *owner;
int main(void){
 @autoreleasepool{
  NSApplication *a=NSApplication.sharedApplication;[a setActivationPolicy:NSApplicationActivationPolicyAccessory];
  owner=[GlideNotch new];a.delegate=owner;[a run];
 }
 return 0;
}

