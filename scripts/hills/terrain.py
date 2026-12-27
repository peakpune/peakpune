# Builds public/hills/terrain.bin.gz from Copernicus DEM GLO-30. Run by hand; the site build does not need it.
#   pip install numpy rasterio
#   For each of N18E073, N19E073, N18E074, N19E074, download from https://copernicus-dem-30m.s3.amazonaws.com/ into one folder:
#     Copernicus_DSM_COG_10_N18_00_E073_00_DEM/Copernicus_DSM_COG_10_N18_00_E073_00_DEM.tif            as N18_00_E073.tif
#     Copernicus_DSM_COG_10_N18_00_E073_00_DEM/AUXFILES/Copernicus_DSM_COG_10_N18_00_E073_00_WBM.tif   as N18_00_E073_w.tif
#   python3 scripts/hills/terrain.py <that folder> public/hills/terrain.bin.gz
# Output: gzipped little-endian uint16, 720 rows (north first) of 342 cells (west first), 1/360 degree each (about 300 m),
# covering 18 to 20 N and 73.15 to 74.10 E. Low 15 bits are metres above sea level; the top bit marks water.
import gzip,sys,numpy as np,rasterio
def mos(s):
    out=np.zeros((7200,7200),'float32')
    for la in(18,19):
        for lo in(73,74):
            with rasterio.open(f"{sys.argv[1]}/N{la}_00_E0{lo}{s}.tif") as d:
                a=d.read(1);assert a.shape==(3600,3600);out[(19-la)*3600:(20-la)*3600,(lo-73)*3600:(lo-72)*3600]=a
    return out
h=mos('')[:,540:3960];w=mos('_w')[:,540:3960]>0
k=10;b=lambda a:a.reshape(a.shape[0]//k,k,a.shape[1]//k,k)
# halfway between mean and max keeps narrow forts visible
H=(b(h).mean((1,3))+b(h).max((1,3)))/2;wet=b(w).mean((1,3))>.5
H[wet]=b(h).min((1,3))[wet]
v=np.clip(np.rint(H),0,32767).astype('<u2')|(wet.astype('<u2')<<15)
print(v.shape,H.max(),H.min(),wet.mean())
raw=v.tobytes();z=gzip.compress(raw,9,mtime=0);print(len(raw),len(z))
open(sys.argv[2],'wb').write(z)
