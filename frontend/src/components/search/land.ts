import { feature } from 'topojson-client';
import atlas from 'world-atlas/countries-110m.json';
import type { Topology, GeometryCollection } from 'topojson-specification';
export const land = feature(
  atlas as unknown as Topology,
  atlas.objects.countries as unknown as GeometryCollection,
);
