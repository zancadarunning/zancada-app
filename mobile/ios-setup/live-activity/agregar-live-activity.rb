# mobile/ios-setup/live-activity/agregar-live-activity.rb
#
# Aviso de carrera en vivo para iPhone (Live Activity): pantalla bloqueada, Dynamic Island / notch y centro de notificaciones. `npx cap add ios` no lo trae.
# Este script copia las fuentes de esta carpeta al proyecto iOS, crea el target de extension "RunLiveActivity" (widget), lo incrusta en la app y registra los
# archivos del plugin (ZancadaRunNotificationPlugin, ViewController) en el target App. Es idempotente: si el target ya existe, no hace nada.
# Tambien hace falta (una sola vez, ya lo hace aplicar-info-plist.js) NSSupportsLiveActivities en el Info.plist de la app, y que Main.storyboard use ViewController
# (modulo App) en vez de CAPBridgeViewController: el script lo cambia.
#
# Uso, desde la carpeta mobile/ (con CocoaPods instalado, que trae la libreria xcodeproj):
#   GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec ruby ios-setup/live-activity/agregar-live-activity.rb
# Requisitos: iOS 16.2 o mas para la actividad (la app sigue en iOS 15; en versiones viejas no hace nada). Para instalarla en un iPhone real el equipo de Apple
# tiene que poder crear el identificador org.zancada.app.RunLiveActivity (la firma automatica de Xcode lo hace sola).
require 'fileutils'
require 'xcodeproj'

BASE = File.expand_path(File.join(__dir__, '..', '..'))
IOS = File.join(BASE, 'ios', 'App')
SRC = __dir__
PROJ = File.join(IOS, 'App.xcodeproj')
abort("No existe #{PROJ}. Corre antes `npx cap add ios`.") unless File.exist?(PROJ)

proj = Xcodeproj::Project.open(PROJ)
if proj.targets.any? { |t| t.name == 'RunLiveActivity' }
  puts 'El target RunLiveActivity ya existe: sin cambios.'
  exit 0
end

# 1) fuentes al proyecto
ext_dir = File.join(IOS, 'RunLiveActivity')
FileUtils.mkdir_p(ext_dir)
%w[ZancadaRunAttributes.swift TogglePauseIntent.swift RunLiveActivity.swift Info.plist].each { |f| FileUtils.cp(File.join(SRC, f), File.join(ext_dir, f)) }
%w[ZancadaRunNotificationPlugin.swift ZancadaCadencePlugin.swift ViewController.swift].each { |f| FileUtils.cp(File.join(SRC, f), File.join(IOS, 'App', f)) }

# 2) el controlador principal propio (registra el plugin) en el storyboard
sb = File.join(IOS, 'App', 'Base.lproj', 'Main.storyboard')
s = File.read(sb)
s = s.sub('customClass="CAPBridgeViewController" customModule="Capacitor"', 'customClass="ViewController" customModule="App" customModuleProvider="target"')
File.write(sb, s)

# 2b) con el SceneDelegate de Capacitor 8 el controlador se crea en codigo (el storyboard no se usa): se cambia ahi tambien
sd = File.join(IOS, 'App', 'SceneDelegate.swift')
if File.exist?(sd)
  t = File.read(sd)
  File.write(sd, t.sub('window?.rootViewController = CAPBridgeViewController()', 'window?.rootViewController = ViewController()'))
end

# 3) target de la extension
app = proj.targets.find { |t| t.name == 'App' }
team = app.build_configurations.first.build_settings['DEVELOPMENT_TEAM']
ext = proj.new_target(:app_extension, 'RunLiveActivity', :ios, '16.2')
grp = proj.main_group.new_group('RunLiveActivity', 'RunLiveActivity')
attrs = grp.new_file('ZancadaRunAttributes.swift')
intent = grp.new_file('TogglePauseIntent.swift')
widget = grp.new_file('RunLiveActivity.swift')
grp.new_file('Info.plist')
ext.add_file_references([attrs, intent, widget])
app_grp = proj.main_group['App']
plugin = app_grp.new_file('ZancadaRunNotificationPlugin.swift')
cadence = app_grp.new_file('ZancadaCadencePlugin.swift')
vc = app_grp.new_file('ViewController.swift')
app.add_file_references([plugin, cadence, vc, attrs, intent])   # el intent del boton de pausa tambien: el sistema lo ejecuta dentro de la app   # ZancadaRunAttributes lo compilan los dos targets
ext.add_system_framework('WidgetKit')
ext.add_system_framework('SwiftUI')
ext.build_configurations.each do |c|
  b = c.build_settings
  b['PRODUCT_BUNDLE_IDENTIFIER'] = 'org.zancada.app.RunLiveActivity'
  b['INFOPLIST_FILE'] = 'RunLiveActivity/Info.plist'
  b['GENERATE_INFOPLIST_FILE'] = 'NO'
  b['SWIFT_VERSION'] = '5.0'
  b['TARGETED_DEVICE_FAMILY'] = '1'
  b['IPHONEOS_DEPLOYMENT_TARGET'] = '16.2'
  b['DEVELOPMENT_TEAM'] = team if team
  b['CODE_SIGN_STYLE'] = 'Automatic'
  b['MARKETING_VERSION'] = app.build_configurations.first.build_settings['MARKETING_VERSION'] || '1.0'   # la extension y la app deben llevar la misma version
  b['CURRENT_PROJECT_VERSION'] = app.build_configurations.first.build_settings['CURRENT_PROJECT_VERSION'] || '1'
  b['SKIP_INSTALL'] = 'YES'
  b['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
  b['PRODUCT_NAME'] = '$(TARGET_NAME)'
end
embed = app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.symbol_dst_subfolder_spec = :plug_ins
bf = embed.add_file_reference(ext.product_reference, true)
bf.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
app.add_dependency(ext)
proj.save
puts 'Listo: target RunLiveActivity creado y embebido en App. Falta (si no lo hiciste) `node ios-setup/aplicar-info-plist.js`.'
puts 'Importante: la version (MARKETING_VERSION / CURRENT_PROJECT_VERSION) de la extension debe ser igual a la de la app en cada subida.'
