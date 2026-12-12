# mobile/ios-setup/agregar-privacidad.rb
#
# Apple exige que la app lleve su propio manifiesto de privacidad (PrivacyInfo.xcprivacy), ademas de los de las librerias. `npx cap add ios` no lo trae. Este script copia
# ios-setup/PrivacyInfo.xcprivacy a ios/App/App/ y lo registra como recurso del target App en el proyecto de Xcode. Es idempotente.
# Lo que declara debe coincidir con las etiquetas de privacidad de App Store Connect (ver docs/tiendas-formularios-privacidad.md): si cambia una, hay que cambiar la otra.
#
# Uso, desde la carpeta mobile/ (con CocoaPods instalado, que trae la libreria xcodeproj):
#   GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec ruby ios-setup/agregar-privacidad.rb
require 'fileutils'
require 'xcodeproj'

BASE = File.expand_path(File.join(__dir__, '..'))
APP_DIR = File.join(BASE, 'ios', 'App', 'App')
PROJ = File.join(BASE, 'ios', 'App', 'App.xcodeproj')
abort("No existe #{PROJ}. Corre antes `npx cap add ios`.") unless File.exist?(PROJ)

FileUtils.cp(File.join(__dir__, 'PrivacyInfo.xcprivacy'), File.join(APP_DIR, 'PrivacyInfo.xcprivacy'))

project = Xcodeproj::Project.open(PROJ)
target = project.targets.find { |t| t.name == 'App' } or abort('No se encontró el target App')
group = project.main_group.find_subpath('App', false) or abort('No se encontró el grupo App')

ref = group.files.find { |f| f.path == 'PrivacyInfo.xcprivacy' } || group.new_file('PrivacyInfo.xcprivacy')
unless target.resources_build_phase.files_references.include?(ref)
  target.resources_build_phase.add_file_reference(ref)
end
project.save
puts 'PrivacyInfo.xcprivacy copiado y registrado en el target App.'
