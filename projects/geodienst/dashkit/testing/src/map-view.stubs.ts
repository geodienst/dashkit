import { Component, Directive, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlComponent,
  GeoJSONSourceComponent,
  GeolocateControlDirective,
  LayerComponent,
  MapComponent,
  NavigationControlDirective,
  ScaleControlDirective,
} from '@maplibre/ngx-maplibre-gl';
import { MapView } from '@geodienst/dashkit';

// MapLibre needs WebGL, which the test DOM does not have, so the map, source, layer and controls are replaced by plain stand-ins.
@Component({ selector: 'mgl-map', template: '<ng-content />' })
export class MapStub {
  readonly mapStyle = input();
  readonly center = input();
  readonly zoom = input();
  readonly locale = input();
  readonly fitBounds = input();
  readonly fitBoundsOptions = input();
  readonly cursorStyle = input<string>();
  readonly missingStyleImageResolver = input<(id: string) => void | Promise<void>>();
  readonly mapLoad = output<unknown>();
  readonly moveStart = output<unknown>();
}

@Component({ selector: 'mgl-geojson-source', template: '' })
export class GeoJSONSourceStub {
  readonly id = input();
  readonly data = input();
  readonly cluster = input();
}

// A test triggers a click or hover on the layer by emitting on these outputs.
@Component({ selector: 'mgl-layer', template: '' })
export class LayerStub {
  readonly id = input();
  readonly type = input();
  readonly source = input();
  readonly layout = input();
  readonly layerClick = output<unknown>();
  readonly layerMouseMove = output<unknown>();
  readonly layerMouseLeave = output<unknown>();
}

@Component({ selector: 'mgl-control', template: '<ng-content />' })
export class ControlStub {
  readonly position = input();
}

@Directive({ selector: '[mglNavigation]' })
export class NavigationStub {
  readonly showCompass = input();
}

@Directive({ selector: '[mglScale]' })
export class ScaleStub {}

@Directive({ selector: '[mglGeolocate]' })
export class GeolocateStub {}

// Swaps only MapLibre's components for the stubs; all other imports of MapView stay real,
// so a new import in MapView doesn't break the tests.
export function stubMapLibre() {
  TestBed.overrideComponent(MapView, {
    remove: {
      imports: [
        MapComponent,
        GeoJSONSourceComponent,
        LayerComponent,
        ControlComponent,
        NavigationControlDirective,
        ScaleControlDirective,
        GeolocateControlDirective,
      ],
    },
    add: { imports: [MapStub, GeoJSONSourceStub, LayerStub, ControlStub, NavigationStub, ScaleStub, GeolocateStub] },
  });
}
