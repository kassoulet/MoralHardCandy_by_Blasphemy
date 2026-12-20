#!/usr/bin/env python3
"""tools/mptrows.py XM -> JSON {duration, rows:[[order,row,t],...]}: the row sequence libopenmpt (system libopenmpt.so.0) plays,
rendered in 1 ms blocks (t = libopenmpt position at the first block of the row, so up to +1 ms late). Independent check of re/xmtime.py."""
import ctypes,sys,json
L=ctypes.CDLL('libopenmpt.so.0')
L.openmpt_module_create_from_memory2.restype=ctypes.c_void_p
L.openmpt_module_create_from_memory2.argtypes=[ctypes.c_char_p,ctypes.c_size_t]+[ctypes.c_void_p]*7
L.openmpt_module_get_position_seconds.restype=ctypes.c_double
L.openmpt_module_get_position_seconds.argtypes=[ctypes.c_void_p]
L.openmpt_module_get_duration_seconds.restype=ctypes.c_double
L.openmpt_module_get_duration_seconds.argtypes=[ctypes.c_void_p]
for f in ('openmpt_module_get_current_order','openmpt_module_get_current_row'):
    getattr(L,f).argtypes=[ctypes.c_void_p]
L.openmpt_module_read_stereo.argtypes=[ctypes.c_void_p,ctypes.c_int32,ctypes.c_size_t,ctypes.c_void_p,ctypes.c_void_p]
d=open(sys.argv[1],'rb').read()
m=L.openmpt_module_create_from_memory2(d,len(d),None,None,None,None,None,None,None)
SR=48000; N=48
buf=(ctypes.c_int16*N)(); buf2=(ctypes.c_int16*N)()
out=[]; last=None
while True:
    o=L.openmpt_module_get_current_order(m); r=L.openmpt_module_get_current_row(m)
    if (o,r)!=last: out.append([o,r,round(L.openmpt_module_get_position_seconds(m),5)]); last=(o,r)
    if L.openmpt_module_read_stereo(m,SR,N,buf,buf2)==0: break
print(json.dumps({'duration':L.openmpt_module_get_duration_seconds(m),'rows':out}))
