import hashlib, subprocess as sp, urllib.parse as up, concurrent.futures
# Smaty SHI, Bert Brothers, divlio (CC BY 3.0); Michael Elleray (CC BY 2.0)
# https://creativecommons.org/licenses/by/3.0/  https://creativecommons.org/licenses/by/2.0/
sources = dict(
  city="198_days_in_Hong_Kong_(香港延時攝影_Hong_Kong_Time_Lapse).webm",
  ferry="航拍維港天星小輪2020.webm",
  tram="Timelapse_on_a_double-decker_tram_in_Hong_Kong_Island,_February_2018.webm",
  night="Hong_Kong_Island_Night_Cityscape_2020.webm"
)
def get(pair):
  key,name=pair
  md=hashlib.md5(name.encode()).hexdigest()
  url=f'https://upload.wikimedia.org/wikipedia/commons/{md[0]}/{md[:2]}/'+up.quote(name,safe="(),")
  print(key,url,flush=True)
  ret=sp.call(['curl','-fLsS','--max-time','110','--retry','1','--max-filesize','320000000','-A','HKTravelFilm/1.0 (https://github.com/duwenbin0316/wx-game-app)',url,'-o',key+'.vid'])
  if ret: raise RuntimeError('Download failed for '+key)
with concurrent.futures.ThreadPoolExecutor(3) as pool: list(pool.map(get,sources.items()))
