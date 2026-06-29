import 'ol/ol.css';
import OlMap from 'ol/Map';
import View from 'ol/View';
import Feature from 'ol/Feature';
import GeoJSON from 'ol/format/GeoJSON';
import type { FeatureCollection } from 'geojson';
import type Geometry from 'ol/geom/Geometry';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import { fromLonLat, toLonLat } from 'ol/proj';
import OSM from 'ol/source/OSM';
import VectorSource from 'ol/source/Vector';
import { Fill, Stroke, Style } from 'ol/style';
import type { Coordinate } from 'ol/coordinate';
import type { EventsKey } from 'ol/events';
import { getUid } from 'ol/util';
import { unByKey } from 'ol/Observable';
import type { Extent3857, PerceelProperties, SelectedLocation } from './types';

export interface PerceelMapCallbacks {
  onEmptySelection: () => void;
  onFeatureSelected: (
    feature: Feature<Geometry>,
    coordinate: Coordinate,
    additiveSelection: boolean
  ) => void;
  onMoveEnd: () => void;
}

export interface PerceelMapController {
  clearFeatures: () => void;
  clearSelectedFeature: () => void;
  destroy: () => void;
  getVisibleExtent: () => Extent3857;
  getZoom: () => number;
  getFeatureKey: (feature: Feature<Geometry>) => string;
  readFeatures: (data: FeatureCollection) => Feature<Geometry>[];
  removeFeatureSelection: (feature: Feature<Geometry>) => void;
  selectFeature: (feature: Feature<Geometry>, replaceSelection: boolean) => PerceelProperties;
  setFeatures: (features: Feature<Geometry>[]) => void;
  zoomToCoordinates: (longitude: number, latitude: number, zoom: number) => void;
  zoomToNetherlands: () => void;
}

const NETHERLANDS_CENTER: [number, number] = [5.2913, 52.1326];

const selectedStyle = new Style({
  fill: new Fill({ color: 'rgba(255, 196, 87, 0.42)' }),
  stroke: new Stroke({ color: '#e07a22', width: 3 })
});

const perceelStyle = new Style({
  fill: new Fill({ color: 'rgba(40, 121, 116, 0.12)' }),
  stroke: new Stroke({ color: '#287974', width: 1.4 })
});

export function createPerceelMap(
  target: HTMLElement,
  callbacks: PerceelMapCallbacks
): PerceelMapController {
  const geojson = new GeoJSON();
  const source = new VectorSource<Feature<Geometry>>();
  const vectorLayer = new VectorLayer({
    source,
    style: perceelStyle
  });

  const map = new OlMap({
    target,
    layers: [
      new TileLayer({ source: new OSM() }),
      vectorLayer
    ],
    view: new View({
      center: fromLonLat(NETHERLANDS_CENTER),
      zoom: 8,
      minZoom: 7,
      maxZoom: 21
    })
  });

  const selectedFeatures = new Set<Feature<Geometry>>();
  const eventKeys = [
    map.on('moveend', callbacks.onMoveEnd),
    map.on('singleclick', (event) => {
      const feature = map.forEachFeatureAtPixel(event.pixel, (candidate) => candidate);

      if (feature instanceof Feature) {
        callbacks.onFeatureSelected(feature, event.coordinate, event.originalEvent.shiftKey);
        return;
      }

      callbacks.onEmptySelection();
    })
  ].flat() as EventsKey[];

  return {
    clearFeatures() {
      source.clear();
    },
    clearSelectedFeature() {
      selectedFeatures.forEach((feature) => feature.setStyle(undefined));
      selectedFeatures.clear();
    },
    destroy() {
      unByKey(eventKeys);
      map.setTarget(undefined);
    },
    getVisibleExtent() {
      return map.getView().calculateExtent(map.getSize()) as Extent3857;
    },
    getZoom() {
      return map.getView().getZoom() ?? 0;
    },
    getFeatureKey(feature) {
      return String(feature.getId() ?? getUid(feature));
    },
    readFeatures(data) {
      return geojson.readFeatures(data, {
        dataProjection: 'EPSG:3857',
        featureProjection: 'EPSG:3857'
      }) as Feature<Geometry>[];
    },
    removeFeatureSelection(feature) {
      feature.setStyle(undefined);
      selectedFeatures.delete(feature);
    },
    selectFeature(feature, replaceSelection) {
      if (replaceSelection) {
        selectedFeatures.forEach((selected) => selected.setStyle(undefined));
        selectedFeatures.clear();
      }

      selectedFeatures.add(feature);
      feature.setStyle(selectedStyle);
      return feature.getProperties() as PerceelProperties;
    },
    setFeatures(features) {
      selectedFeatures.clear();
      source.clear();
      source.addFeatures(features);
    },
    zoomToCoordinates(longitude, latitude, zoom) {
      map.getView().animate({
        center: fromLonLat([longitude, latitude]),
        zoom,
        duration: 650
      });
    },
    zoomToNetherlands() {
      map.getView().animate({
        center: fromLonLat(NETHERLANDS_CENTER),
        zoom: 8,
        duration: 450
      });
    }
  };
}

export function coordinateToLocation(coordinate: Coordinate): SelectedLocation {
  const [lon, lat] = toLonLat(coordinate);

  return {
    lon: lon.toFixed(6),
    lat: lat.toFixed(6)
  };
}
