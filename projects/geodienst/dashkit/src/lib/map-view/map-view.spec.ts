import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { clearTranslations, loadTranslations } from '@angular/localize';
import { MatButtonHarness } from '@angular/material/button/testing';
import { StyleSpecification } from 'maplibre-gl';
import { MapButton, MapItem, MapView } from './map-view';
import {
  ControlStub,
  GeoJSONSourceStub,
  GeolocateStub,
  LayerStub,
  MapStub,
  NavigationStub,
  ScaleStub,
  stubMapLibre,
} from '@geodienst/dashkit/testing';

const style: StyleSpecification = { version: 8, sources: {}, layers: [] };

const places: MapItem[] = [
  { name: 'A', icon: 'child_care', location: { lon: 5, lat: 52 } },
  { name: 'B', icon: 'groups', location: { lon: 6, lat: 51 } },
  { name: 'C', icon: 'transgender', location: { lon: 7, lat: 53 } },
];

// Shows all places.
function createMapView() {
  stubMapLibre();
  const fixture = TestBed.createComponent(MapView);
  fixture.componentRef.setInput('basemapStyle', style);
  fixture.componentRef.setInput('items', places);
  fixture.componentRef.setInput('shownItems', places);
  return fixture;
}

function source(fixture: ComponentFixture<unknown>) {
  return fixture.debugElement.query(By.directive(GeoJSONSourceStub))?.componentInstance as GeoJSONSourceStub | undefined;
}

function layer(fixture: ComponentFixture<unknown>) {
  return fixture.debugElement.query(By.directive(LayerStub))?.componentInstance as LayerStub | undefined;
}

// jsdom has neither a canvas context nor the font loading API; these stand-ins record what is drawn.
function stubCanvas() {
  const image = { width: 30, height: 30, data: new Uint8ClampedArray(30 * 30 * 4) };
  const context = {
    scale: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    getImageData: vi.fn(() => image),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.stubGlobal('devicePixelRatio', 1);
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load: vi.fn(async () => []) } });
  return { context, image };
}

const mapButtons: MapButton[] = [
  { id: 'first', icon: 'list', label: 'First' },
  { id: 'second', icon: 'map', label: 'Second' },
];

describe('MapView', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'fonts');
    clearTranslations();
  });

  it('passes the given basemap style to the map', async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    expect(map.mapStyle()).toBe(style);
  });

  it('draws the shown items as features of one map layer, not as one element per item', async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelectorAll('mgl-marker').length).toBe(0);
    expect(fixture.debugElement.queryAll(By.directive(LayerStub)).length).toBe(1);
    expect(source(fixture)?.data()).toEqual({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'Point', coordinates: [5, 52] }, properties: { index: 0, icon: 'child_care' } },
        { type: 'Feature', geometry: { type: 'Point', coordinates: [6, 51] }, properties: { index: 1, icon: 'groups' } },
        { type: 'Feature', geometry: { type: 'Point', coordinates: [7, 53] }, properties: { index: 2, icon: 'transgender' } },
      ],
    });
  });

  it('draws features only for the shown items', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('shownItems', [places[1]]);
    await fixture.whenStable();

    expect(source(fixture)?.data()).toEqual({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [6, 51] }, properties: { index: 0, icon: 'groups' } }],
    });
  });

  it('draws only its own missing images: the icon in the look of the marker icon', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const { context, image } = stubCanvas();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    const addImage = vi.fn();
    map.mapLoad.emit({ addImage });

    // The second one belongs to the basemap.
    await map.missingStyleImageResolver()?.('gd-marker:groups');
    await map.missingStyleImageResolver()?.('airport');

    expect(context.fillText.mock.calls.map(([text]) => text)).toEqual(['groups']);
    expect(addImage.mock.calls).toEqual([['gd-marker:groups', image, { pixelRatio: 1 }]]);
  });

  it('does not cluster the markers by default', async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    expect(source(fixture)?.cluster()).toBe(false);
  });

  it('clusters the markers when cluster is set', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('cluster', true);
    await fixture.whenStable();

    expect(source(fixture)?.cluster()).toBe(true);
  });

  it('draws the missing image of a cluster with its number of items', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const { context, image } = stubCanvas();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    const addImage = vi.fn();
    map.mapLoad.emit({ addImage });

    await map.missingStyleImageResolver()?.('gd-cluster:12');

    expect(context.fillText.mock.calls.map(([text]) => text)).toEqual(['12']);
    expect(addImage.mock.calls).toEqual([['gd-cluster:12', image, { pixelRatio: 1 }]]);
  });

  it('zooms into a clicked cluster and shows the reset button', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('cluster', true);
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    const easeTo = vi.fn();
    const getClusterExpansionZoom = vi.fn(async () => 9);
    map.mapLoad.emit({ easeTo, getSource: () => ({ getClusterExpansionZoom }) });
    const clicked: unknown[] = [];
    fixture.componentInstance.markerClick.subscribe((item) => clicked.push(item));

    layer(fixture)?.layerClick.emit({
      features: [{ geometry: { type: 'Point', coordinates: [5.5, 51.5] }, properties: { cluster_id: 7 } }],
    });
    await fixture.whenStable();

    expect(getClusterExpansionZoom).toHaveBeenCalledWith(7);
    expect(easeTo).toHaveBeenCalledWith({ center: [5.5, 51.5], zoom: 9 });
    expect(clicked).toEqual([]);
    expect(await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness)).toHaveLength(1);
  });

  it('shows the number of shown items of all items in the count gauge', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('shownItems', [places[0]]);
    await fixture.whenStable();

    const gauge = fixture.nativeElement.querySelector('gd-count-gauge');
    expect(gauge?.querySelector('.count')?.textContent).toBe('1');
    expect(gauge?.textContent).toContain('of 3');
  });

  it('shows the logo next to the count gauge', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('logo', 'some/logo.png');
    await fixture.whenStable();

    const logo = fixture.nativeElement.querySelector('gd-image img');
    expect(logo?.getAttribute('src')).toBe('some/logo.png');
  });

  it('shows no logo without one', async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('gd-image')).toBeNull();
  });

  it('shows a legend of the marker icons with the given labels', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('legendLabels', { transgender: 'Trans people' });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('gd-legend')?.textContent).toContain('Trans people');
  });

  it('shows the count gauge next to the legend instead of in the bottom right corner on a small screen', async () => {
    // jsdom has no matchMedia; this stand-in matches every media query, like a smartphone screen would match the small ones.
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query, addListener() {}, removeListener() {} }));
    const fixture = createMapView();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.bottom-left gd-legend + gd-count-gauge')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('gd-count-gauge').length).toBe(1);
  });

  it('shows the reset button only as icon next to the count gauge on a small screen', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query, addListener() {}, removeListener() {} }));
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;

    map.moveStart.emit({ originalEvent: new WheelEvent('wheel') });
    await fixture.whenStable();

    const button = fixture.nativeElement.querySelector('.bottom-left gd-count-gauge + button');
    expect(button?.textContent?.trim()).toBe('restart_alt');
    expect(button?.getAttribute('aria-label')).toBe('Reset');
  });

  it('emits the item of a clicked marker', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const clicked: unknown[] = [];
    fixture.componentInstance.markerClick.subscribe((item) => clicked.push(item));

    layer(fixture)?.layerClick.emit({ features: [{ properties: { index: 1 } }] });

    expect(clicked).toEqual([places[1]]);
  });

  it('shows the name of an item as tooltip at the pointer, with a pointer cursor, while hovering over its marker', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;

    layer(fixture)?.layerMouseMove.emit({ features: [{ properties: { index: 1 } }], point: { x: 100, y: 50 } });
    await fixture.whenStable();

    const tooltip: HTMLElement | null = fixture.nativeElement.querySelector('[role=tooltip]');
    expect(tooltip?.textContent?.trim()).toBe('B');
    expect(tooltip?.style.left).toBe('100px');
    expect(tooltip?.style.top).toBe('50px');
    expect(map.cursorStyle()).toBe('pointer');
  });

  it('hides the tooltip and the pointer cursor when the pointer leaves the marker', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    layer(fixture)?.layerMouseMove.emit({ features: [{ properties: { index: 1 } }], point: { x: 100, y: 50 } });
    await fixture.whenStable();
    // Guards the assertions below: without a tooltip they would pass for the wrong reason.
    expect(fixture.nativeElement.querySelector('[role=tooltip]')).not.toBeNull();

    layer(fixture)?.layerMouseLeave.emit({});
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role=tooltip]')).toBeNull();
    expect(map.cursorStyle()).toBe('');
  });

  it('shows no tooltip while hovering over a cluster', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('cluster', true);
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;

    layer(fixture)?.layerMouseMove.emit({ features: [{ properties: { cluster_id: 7 } }], point: { x: 100, y: 50 } });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role=tooltip]')).toBeNull();
    expect(map.cursorStyle()).toBe('pointer');
  });

  it("shows MapLibre's zoom buttons without the compass", async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    const navigation = fixture.debugElement.query(By.directive(NavigationStub))?.injector.get(NavigationStub);
    expect(navigation?.showCompass()).toBe(false);
  });

  it("shows MapLibre's scale bar", async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    expect(fixture.debugElement.query(By.directive(ScaleStub))).not.toBeNull();
  });

  it("shows MapLibre's geolocate button", async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    expect(fixture.debugElement.query(By.directive(GeolocateStub))).not.toBeNull();
  });

  it('shows the given buttons with icon and label as controls in the top right corner, below the other controls', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('buttons', mapButtons);
    await fixture.whenStable();

    // MapLibre stacks the controls of a corner in the order they are added. Controls created in an @for are added
    // before the static ones, so all buttons share the last, static control, which is added after the locate button.
    const last = fixture.debugElement.queryAll(By.directive(ControlStub)).at(-1)!;
    expect((last.componentInstance as ControlStub).position()).toBe('top-right');
    const buttons: HTMLElement[] = [...last.nativeElement.querySelectorAll('button')];
    expect(buttons.map((button) => button?.querySelector('mat-icon')?.textContent.trim())).toEqual(['list', 'map']);
    expect(buttons.map((button) => button?.getAttribute('aria-label'))).toEqual(['First', 'Second']);
    expect(buttons.map((button) => button?.textContent)).toEqual([
      expect.stringContaining('First'),
      expect.stringContaining('Second'),
    ]);
  });

  it('emits the id of a clicked button', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('buttons', mapButtons);
    await fixture.whenStable();
    const clicked: string[] = [];
    fixture.componentInstance.buttonClick.subscribe((id) => clicked.push(id));

    [...fixture.nativeElement.querySelectorAll('mgl-control button')].at(-1)?.click();

    expect(clicked).toEqual(['second']);
  });

  it('shows only the icons of the buttons with iconOnly, keeping the label for screen readers', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('buttons', mapButtons);
    fixture.componentRef.setInput('iconOnly', true);
    await fixture.whenStable();

    const button = [...fixture.nativeElement.querySelectorAll('mgl-control button')].at(-1);
    // "map" is the icon's ligature, the only text left.
    expect(button?.textContent.trim()).toBe('map');
    expect(button?.getAttribute('aria-label')).toBe('Second');
  });

  it('passes the zoom button labels in the loaded language to the map', async () => {
    loadTranslations({ 'mapView.zoomIn': 'Vergrößern', 'mapView.zoomOut': 'Verkleinern' });
    const fixture = createMapView();
    await fixture.whenStable();

    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    expect(map.locale()).toEqual({ 'NavigationControl.ZoomIn': 'Vergrößern', 'NavigationControl.ZoomOut': 'Verkleinern' });
  });

  it("collapses MapLibre's expanded attribution after 5 seconds, so it does not cover the map on a small screen", async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    // On small screens MapLibre shows its compact attribution expanded until the user drags the map.
    const container = document.createElement('div');
    container.innerHTML = '<details class="maplibregl-ctrl-attrib maplibregl-compact maplibregl-compact-show"></details>';
    const attribution = container.firstElementChild!;
    vi.useFakeTimers();

    map.mapLoad.emit({ getContainer: () => container });

    vi.advanceTimersByTime(4999);
    expect(attribution.classList.contains('maplibregl-compact-show')).toBe(true);
    vi.advanceTimersByTime(1);
    expect(attribution.classList.contains('maplibregl-compact-show')).toBe(false);
  });

  it('fits the map to the bounds of all items, also the ones not shown', async () => {
    const fixture = createMapView();
    fixture.componentRef.setInput('shownItems', [places[0]]);
    await fixture.whenStable();

    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    expect(map.fitBounds()).toEqual([[5, 51], [7, 53]]);
  });

  it('fits the map to all items again and emits reset when the reset button is clicked', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    const fitBounds = vi.fn();
    map.mapLoad.emit({ fitBounds });
    map.moveStart.emit({ originalEvent: new WheelEvent('wheel') });
    const resets: unknown[] = [];
    fixture.componentInstance.reset.subscribe(() => resets.push(true));

    await (await TestbedHarnessEnvironment.loader(fixture).getHarness(MatButtonHarness.with({ text: /Reset/ }))).click();

    expect(fitBounds).toHaveBeenCalledWith([[5, 51], [7, 53]], { padding: 50, maxZoom: 10 });
    expect(resets.length).toBe(1);
  });

  it('flies to an item and shows the reset button when zoomTo is called', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    const flyTo = vi.fn();
    map.mapLoad.emit({ flyTo });

    fixture.componentInstance.zoomTo(places[0]);

    expect(flyTo).toHaveBeenCalledWith({ center: [5, 52], zoom: 14 });
    expect(await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness)).toHaveLength(1);
  });

  it('shows the reset button label in the loaded language', async () => {
    loadTranslations({ 'mapView.reset': 'Zurücksetzen' });
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    map.moveStart.emit({ originalEvent: new WheelEvent('wheel') });

    const button = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatButtonHarness);
    expect(await button.getText()).toContain('Zurücksetzen');
  });

  it('hides the reset button at start and after a move started by code', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;

    map.moveStart.emit({});

    expect(await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness)).toHaveLength(0);
  });

  it('shows the reset button after the user moved the map', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;

    map.moveStart.emit({ originalEvent: new WheelEvent('wheel') });

    expect(await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness)).toHaveLength(1);
  });

  it('shows the reset button when the items are filtered', async () => {
    const fixture = createMapView();
    await fixture.whenStable();

    fixture.componentRef.setInput('filtered', true);

    expect(await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(MatButtonHarness)).toHaveLength(1);
  });

  it('hides the reset button again after it was clicked', async () => {
    const fixture = createMapView();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapStub)).componentInstance as MapStub;
    map.moveStart.emit({ originalEvent: new WheelEvent('wheel') });
    const loader = TestbedHarnessEnvironment.loader(fixture);

    await (await loader.getHarness(MatButtonHarness)).click();

    expect(await loader.getAllHarnesses(MatButtonHarness)).toHaveLength(0);
  });
});
