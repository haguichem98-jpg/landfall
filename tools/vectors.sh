set -e
M=npm/node_modules/.bin/mapshaper
$M raw/countries_fixed.geojson snap-interval=0.0005 snap -clean gap-fill-area=2km2 -simplify dp interval=90 keep-shapes -rename-layers countries \
  -innerlines + name=borders -target countries -o out/countries.topo.json format=topojson target=countries,borders quantization=1000000
$M raw/ne_10m_rivers_lake_centerlines.geojson -filter 'scalerank<=8 && featurecla!="Lake Centerline"' -each 'r=scalerank' -filter-fields r -simplify dp interval=120 -o out/rivers.topo.json format=topojson quantization=200000
ls -la out; gzip -k9c out/countries.topo.json | wc -c; gzip -k9c out/rivers.topo.json | wc -c
