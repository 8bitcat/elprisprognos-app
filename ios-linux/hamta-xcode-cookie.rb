# Hämtar nedladdningskakan (ADCDownloadAuth) för Xcode.xip med den sparade Apple ID-sessionen (fastlane/spaceship),
# samma väg som verktyget xcodes använder. Skriver en cookie-fil i Netscape-format som curl kan läsa (-b).
# Skriver ALDRIG ut kakorna. Är sessionen ute: SESSION_UTGANGEN (kör app/tools/apple-inloggning.ps1 -Tyst).
#   ruby hamta-xcode-cookie.rb <utfil> [/Developer_Tools/Xcode_27.1/Xcode_27.1.xip]
require 'spaceship'

ut = ARGV[0] or abort('ange utfil')
sokvag = ARGV[1] || '/Developer_Tools/Xcode_27.1/Xcode_27.1.xip'
user = File.read(File.join(Dir.home, '.secrets', 'apple-id.txt')).strip

c = Spaceship::TunesClient.new
c.user = user
abort('SESSION_UTGANGEN') unless c.send(:load_session_from_file) && (c.send(:fetch_olympus_session) rescue false)

# listDownloads.action sätter ADCDownloadAuth när sessionen (myacinfo) är giltig.
# (developerservices2.apple.com/services/download svarar 403 med en App Store Connect-session.)
resp = c.client.post('https://developer.apple.com/services-account/QH65B2/downloadws/listDownloads.action')
puts "listDownloads HTTP #{resp.status} (sökväg #{sokvag})"

jar = c.instance_variable_get(:@cookie)
kakor = jar.cookies.select { |k| k.domain.to_s =~ /apple\.com\z/ }
namn = kakor.map(&:name)
puts "ADCDownloadAuth: #{namn.include?('ADCDownloadAuth') ? 'JA' : 'NEJ'}"
File.open(ut, 'w', 0o600) do |f|
  f.puts '# Netscape HTTP Cookie File'
  kakor.each do |k|
    dom = k.domain.to_s
    dom = ".#{dom}" unless dom.start_with?('.')
    f.puts [dom, 'TRUE', k.path || '/', k.secure ? 'TRUE' : 'FALSE', (k.expires ? k.expires.to_i : 0), k.name, k.value].join("\t")
  end
end
puts "skrev #{kakor.size} kakor till #{ut}"
