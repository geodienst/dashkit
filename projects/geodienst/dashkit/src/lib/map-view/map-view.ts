import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Component, computed, DestroyRef, ElementRef, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import {
  ControlComponent,
  GeoJSONSourceComponent,
  GeolocateControlDirective,
  LayerComponent,
  MapComponent,
  NavigationControlDirective,
  ScaleControlDirective,
} from '@maplibre/ngx-maplibre-gl';
import {
  GeoJSONSource,
  LngLatBoundsLike,
  Map,
  MapLayerMouseEvent,
  MapLibreEvent,
  StyleSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';
import { map } from 'rxjs';
import { CountGauge } from '../count-gauge/count-gauge';
import { Image } from '../image/image';
import { Legend } from '../legend/legend';
import { MarkerIcon } from '../marker-icon/marker-icon';

// What the map needs of an item: where its marker goes, its icon, and its name, shown as tooltip.
export interface MapItem {
  name: string;
  icon: string;
  location: { lon: number; lat: number };
}

// A button shown as a map control; buttonClick emits its id.
export interface MapButton {
  id: string;
  icon: string;
  label: string;
}

@Component({
  imports: [
    MapComponent,
    GeoJSONSourceComponent,
    LayerComponent,
    ControlComponent,
    NavigationControlDirective,
    ScaleControlDirective,
    GeolocateControlDirective,
    CountGauge,
    Image,
    Legend,
    MarkerIcon,
    MatButton,
    MatIcon,
  ],
  selector: 'gd-map-view',
  styleUrl: './map-view.css',
  templateUrl: './map-view.html',
})
export class MapView<T extends MapItem> {
  // The map is shown once the style is set.
  readonly basemapStyle = input<StyleSpecification>();
  // All items; the bounds and the count gauge's total cover them.
  readonly items = input<T[]>([]);
  // Only these get a marker.
  readonly shownItems = input<T[]>([]);
  // All markers are features of one source, drawn by one WebGL layer: one DOM element per marker gets slow with many items.
  protected readonly features = computed(() => ({
    type: 'FeatureCollection' as const,
    features: this.shownItems().map((item, index) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [item.location.lon, item.location.lat] },
      // index: position in shownItems, to find the item of a clicked or hovered feature.
      properties: { index, icon: item.icon },
    })),
  }));
  // The images don't exist in the basemap's sprite; MapLibre asks drawImage for each one the first time it is needed.
  // The prefixes keep them apart from the basemap's own images.
  protected readonly layout: SymbolLayerSpecification['layout'] = {
    'icon-image': [
      'case',
      ['has', 'point_count'],
      ['concat', 'gd-cluster:', ['get', 'point_count_abbreviated']],
      ['concat', 'gd-marker:', ['get', 'icon']],
    ],
    'icon-allow-overlap': true,
  };
  // Set while the caller filters the items; shows the reset button.
  readonly filtered = input(false);
  // Groups markers that are close to each other into one marker with their number; a click on it zooms in.
  readonly cluster = input(false);
  readonly markerClick = output<T>();
  readonly reset = output();
  // Shown in the top right corner below MapLibre's own controls, in this order.
  readonly buttons = input<MapButton[]>([]);
  // Only the icons; the label stays as aria-label.
  readonly iconOnly = input(false);
  // Shown next to the count gauge, e.g. a funding logo.
  readonly logo = input<string>();
  // Icon name → label for the legend; the order of the keys is the order in the legend.
  readonly legendLabels = input<Record<string, string>>({});
  protected readonly iconOf = (item: T) => item.icon;
  // On a smartphone-sized screen (below 600px) the count gauge sits next to the legend instead of in the bottom right corner.
  protected readonly small = toSignal(
    inject(BreakpointObserver)
      .observe(Breakpoints.XSmall)
      .pipe(map((state) => state.matches)),
  );
  readonly buttonClick = output<string>();
  // Translated labels of MapLibre's own controls, keyed by MapLibre's text ids.
  protected readonly locale = {
    'NavigationControl.ZoomIn': $localize`:@@mapView.zoomIn:Zoom in`,
    'NavigationControl.ZoomOut': $localize`:@@mapView.zoomOut:Zoom out`,
  };
  // Smallest box around all items; undefined while there are none, so the default view stays.
  protected readonly bounds = computed((): LngLatBoundsLike | undefined => {
    const locations = this.items().map((item) => item.location);
    if (locations.length === 0) return undefined;
    const lons = locations.map((location) => location.lon);
    const lats = locations.map((location) => location.lat);
    return [
      [Math.min(...lons), Math.min(...lats)],
      [Math.max(...lons), Math.max(...lats)],
    ];
  });
  protected readonly fitBoundsOptions = { padding: 50, maxZoom: 10 };
  // Set by the map's load event; needed to move the map back on reset.
  protected map?: Map;
  private readonly destroyRef = inject(DestroyRef);
  // On small screens MapLibre shows its attribution expanded until the user drags the map; it covers too much, so it collapses after 5 seconds.
  protected onMapLoad(map: Map) {
    this.map = map;
    const timeout = setTimeout(
      () => map.getContainer().querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'),
      5000,
    );
    this.destroyRef.onDestroy(() => clearTimeout(timeout));
  }
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  // Draws the image of a marker ("gd-marker:<icon>") or of a cluster ("gd-cluster:<number of items>") on a canvas.
  // Colours, size and icon font are read from a hidden gd-marker-icon, so the markers look like it and follow the app's theme.
  protected readonly drawImage = async (id: string) => {
    const [kind, text] = id.split(':');
    if (kind !== 'gd-marker' && kind !== 'gd-cluster') return;
    const marker = this.host.nativeElement.querySelector<HTMLElement>('.probe .marker')!;
    const markerStyle = getComputedStyle(marker);
    const iconStyle = getComputedStyle(marker.querySelector('mat-icon')!);
    const font =
      kind === 'gd-marker' ? `${iconStyle.fontSize} ${iconStyle.fontFamily}` : `bold 12px ${markerStyle.fontFamily}`;
    // Without the icon font the canvas would draw the icon's name as text.
    await document.fonts.load(font, text);
    const size = marker.offsetWidth;
    const border = parseFloat(markerStyle.borderTopWidth);
    const pixelRatio = Math.ceil(devicePixelRatio);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * pixelRatio;
    const context = canvas.getContext('2d')!;
    context.scale(pixelRatio, pixelRatio);
    context.beginPath();
    context.arc(size / 2, size / 2, (size - border) / 2, 0, 2 * Math.PI);
    context.fillStyle = markerStyle.backgroundColor;
    context.fill();
    context.lineWidth = border;
    context.strokeStyle = markerStyle.borderTopColor;
    context.stroke();
    context.font = font;
    context.fillStyle = markerStyle.color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, size / 2, size / 2);
    this.map?.addImage(id, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio });
  };
  // A click on a marker emits its item; a click on a cluster zooms in until the cluster splits up.
  protected async onLayerClick(event: MapLayerMouseEvent) {
    const feature = event.features?.[0];
    if (!feature) return;
    const clusterId = feature.properties['cluster_id'];
    if (clusterId === undefined) {
      this.markerClick.emit(this.shownItems()[feature.properties['index']]);
      return;
    }
    // Counts as a move, so the reset button appears.
    this.movedByUser.set(true);
    const zoom = await this.map?.getSource<GeoJSONSource>('items')?.getClusterExpansionZoom(clusterId);
    if (feature.geometry.type === 'Point') {
      this.map?.easeTo({ center: feature.geometry.coordinates as [number, number], zoom });
    }
  }
  // Set while the pointer is over a marker or a cluster; name, the tooltip text, is only set over a marker.
  protected readonly hovered = signal<{ name?: string; x: number; y: number } | undefined>(undefined);
  protected onLayerMove(event: MapLayerMouseEvent) {
    const index = event.features?.[0]?.properties['index'];
    this.hovered.set({ name: this.shownItems()[index]?.name, x: event.point.x, y: event.point.y });
  }
  // The reset button is only shown if the user moved the map or a filter is set.
  protected readonly movedByUser = signal(false);
  // Only moves started by the user (scroll, drag, zoom buttons) carry the original browser event.
  protected onMoveStart(event: MapLibreEvent<unknown>) {
    if (event.originalEvent) this.movedByUser.set(true);
  }
  // Zooms back to all items and lets the caller reset its filters.
  protected resetView() {
    const bounds = this.bounds();
    if (bounds) this.map?.fitBounds(bounds, this.fitBoundsOptions);
    this.movedByUser.set(false);
    this.reset.emit();
  }
  // Flies the map to one item; counts as a move, so the reset button appears.
  zoomTo(item: T) {
    const { lon, lat } = item.location;
    this.map?.flyTo({ center: [lon, lat], zoom: 14 });
    this.movedByUser.set(true);
  }
}
