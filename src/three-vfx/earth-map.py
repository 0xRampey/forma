"""Rebuild the two data channels from Natural Earth public-domain vectors."""
import json, subprocess, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops
def features(name):
    url='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_'+name+'.geojson'
    return json.loads(subprocess.check_output(['curl','-fsSL',url]))['features']
def uv(p):
    return (p[0]+180)*4096/360,(90-p[1])*2048/180
land=Image.new('L',(4096,2048))
draw=ImageDraw.Draw(land)
for f in features('land'):
    g=f['geometry']
    for poly in g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]:
        for i,ring in enumerate(poly):
            draw.polygon(list(map(uv,ring)),fill=0 if i else 255)
lights=Image.new('L',land.size)
draw=ImageDraw.Draw(lights)
for f in features('populated_places_simple'):
    x,y=uv(f['geometry']['coordinates'])
    pop=max(1,f['properties']['pop_max'])
    size=max(1,min(6,(math.log10(pop)-3.6)*1.65))
    draw.ellipse((x-size,y-size,x+size,y+size),fill=int(55+size*32))
lights=ImageChops.add(lights,lights.filter(ImageFilter.GaussianBlur(6)))
coast=land.filter(ImageFilter.GaussianBlur(9))
Image.merge('RGB',(land,lights,coast)).resize((2048,1024),Image.Resampling.LANCZOS).save(Path(__file__).with_name('earth-data.png'))
