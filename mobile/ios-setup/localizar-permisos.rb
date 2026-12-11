# mobile/ios-setup/localizar-permisos.rb
#
# Traduce los textos de permisos de iOS (ubicación, Fotos, cámara) a los 6 idiomas de la app. El Info.plist solo trae el español; con esto el aviso de permiso sale en el idioma
# del teléfono. Copia los archivos de ios-setup/permisos/<idioma>.strings a ios/App/App/<idioma>.lproj/InfoPlist.strings y los registra en el proyecto de Xcode (grupo de
# variantes "InfoPlist.strings" + regiones conocidas). Es idempotente: se puede correr después de cada `npx cap add ios`.
#
# Uso, desde la carpeta mobile/ (con CocoaPods instalado, que trae la librería xcodeproj):
#   GEM_HOME="$(dirname $(dirname $(readlink -f $(which pod))))/libexec" ruby ios-setup/localizar-permisos.rb
#   (en Homebrew:  GEM_HOME=/opt/homebrew/Cellar/cocoapods/<version>/libexec ruby ios-setup/localizar-permisos.rb)
require 'fileutils'
require 'xcodeproj'

LANGS = %w[es en pt fr it de].freeze
BASE  = File.expand_path(File.join(__dir__, '..'))
APP_DIR = File.join(BASE, 'ios', 'App', 'App')
PROJ  = File.join(BASE, 'ios', 'App', 'App.xcodeproj')
abort("No existe #{PROJ}. Corre antes `npx cap add ios`.") unless File.exist?(PROJ)

project = Xcodeproj::Project.open(PROJ)
target  = project.targets.find { |t| t.name == 'App' } or abort('No se encontró el target App')
group   = project.main_group.find_subpath('App', false) or abort('No se encontró el grupo App')

# 1) archivos en disco
LANGS.each do |l|
  dir = File.join(APP_DIR, "#{l}.lproj")
  FileUtils.mkdir_p(dir)
  FileUtils.cp(File.join(__dir__, 'permisos', "#{l}.strings"), File.join(dir, 'InfoPlist.strings'))
end

# 2) regiones conocidas del proyecto
root = project.root_object
root.known_regions = (root.known_regions + LANGS).uniq

# 3) grupo de variantes InfoPlist.strings (una sola vez) con una referencia por idioma
variant = group.children.find { |c| c.isa == 'PBXVariantGroup' && c.name == 'InfoPlist.strings' }
unless variant
  variant = group.new_variant_group('InfoPlist.strings')
  target.resources_build_phase.add_file_reference(variant)
end
LANGS.each do |l|
  next if variant.children.any? { |c| c.name == l }
  ref = variant.new_reference("#{l}.lproj/InfoPlist.strings")
  ref.name = l
  ref.last_known_file_type = 'text.plist.strings'
end
project.save
puts "Permisos localizados en #{LANGS.join(', ')} y registrados en el proyecto de Xcode."
