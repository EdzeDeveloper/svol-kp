<script lang="ts">
  import { onMount } from 'svelte';
  import type Feature from 'ol/Feature';
  import type Geometry from 'ol/geom/Geometry';
  import type { Coordinate } from 'ol/coordinate';
  import { searchAddresses } from './lib/addressSearch';
  import { fetchPercelenByExtent, publicOwnerNotice } from './lib/kadaster';
  import {
    formatPropertyValue,
    getPerceelTitle,
    getPropertyEntries,
    getReadableDataEntries,
    getSelectedPerceelByKey,
    getSummaryEntries
  } from './lib/perceelDisplay';
  import {
    coordinateToLocation,
    createPerceelMap,
    type PerceelMapController
  } from './lib/perceelMap';
  import type { AddressSearchResult, SelectedPerceel } from './lib/types';

  let mapElement: HTMLDivElement;
  let perceelMap: PerceelMapController | null = null;
  let selectedPercelen: SelectedPerceel[] = [];
  let activeSelectedKey: string | null = null;
  let status = 'Zoom in tot straatniveau om percelen te laden.';
  let loading = false;
  let error = '';
  let featureCount = 0;
  let detailsOpen = true;
  let searchQuery = '';
  let searchResults: AddressSearchResult[] = [];
  let searchingAddress = false;

  const ownerNotice = publicOwnerNotice();
  const requiredZoom = 15.4;
  let loadTimer: number | undefined;
  let searchTimer: number | undefined;
  let activeRequest: AbortController | null = null;
  let activeSearchRequest: AbortController | null = null;

  $: activePerceel = getSelectedPerceelByKey(selectedPercelen, activeSelectedKey);
  $: hasSelection = selectedPercelen.length > 0;
  $: showDetails = hasSelection && detailsOpen;

  function clearSelection() {
    perceelMap?.clearSelectedFeature();
    selectedPercelen = [];
    activeSelectedKey = null;
  }

  function selectFeature(
    feature: Feature<Geometry>,
    coordinate: Coordinate,
    additiveSelection: boolean
  ) {
    if (!perceelMap) return;

    const key = perceelMap.getFeatureKey(feature);
    const isAlreadySelected = selectedPercelen.some((perceel) => perceel.key === key);

    if (additiveSelection && isAlreadySelected) {
      perceelMap.removeFeatureSelection(feature);
      selectedPercelen = selectedPercelen.filter((perceel) => perceel.key !== key);
      activeSelectedKey = selectedPercelen.at(-1)?.key ?? null;
      return;
    }

    const properties = perceelMap.selectFeature(feature, !additiveSelection);
    const selectedPerceel = {
      key,
      location: coordinateToLocation(coordinate),
      properties
    };

    selectedPercelen = additiveSelection
      ? [...selectedPercelen.filter((perceel) => perceel.key !== key), selectedPerceel]
      : [selectedPerceel];
    activeSelectedKey = key;
    detailsOpen = true;
  }

  async function loadVisiblePercelen() {
    if (!perceelMap) return;

    if (perceelMap.getZoom() < requiredZoom) {
      perceelMap.clearFeatures();
      clearSelection();
      featureCount = 0;
      status = 'Zoom verder in om kadastrale percelen op te halen.';
      error = '';
      return;
    }

    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    loading = true;
    error = '';
    status = 'Percelen laden via PDOK/Kadaster...';

    try {
      const extent = perceelMap.getVisibleExtent();
      const data = await fetchPercelenByExtent(extent, request.signal);
      const features = perceelMap.readFeatures(data);

      if (activeRequest !== request) return;
      perceelMap.setFeatures(features);
      featureCount = features.length;
      status = features.length
        ? `${features.length} percelen geladen. Shift+klik om meerdere percelen te selecteren.`
        : 'Geen percelen gevonden in dit kaartbeeld.';
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === 'AbortError') return;
      error = loadError instanceof Error ? loadError.message : 'Onbekende fout bij laden.';
      status = 'Laden mislukt.';
    } finally {
      if (activeRequest === request) loading = false;
    }
  }

  function scheduleLoad() {
    window.clearTimeout(loadTimer);
    loadTimer = window.setTimeout(loadVisiblePercelen, 320);
  }

  function zoomToNetherlands() {
    perceelMap?.zoomToNetherlands();
  }

  function useLocation() {
    if (!navigator.geolocation) {
      error = 'Geolocatie is niet beschikbaar in deze browser.';
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        perceelMap?.zoomToCoordinates(position.coords.longitude, position.coords.latitude, 17);
      },
      () => {
        error = 'Kon je locatie niet ophalen.';
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function toggleDetails() {
    detailsOpen = !detailsOpen;
  }

  async function searchAddress() {
    await runAddressSearch({ focusFirstResult: true });
  }

  function scheduleAddressSearch() {
    window.clearTimeout(searchTimer);

    const query = searchQuery.trim();
    if (query.length < 3) {
      activeSearchRequest?.abort();
      searchResults = [];
      searchingAddress = false;
      return;
    }

    searchTimer = window.setTimeout(() => {
      void runAddressSearch({ focusFirstResult: false });
    }, 260);
  }

  async function runAddressSearch({ focusFirstResult }: { focusFirstResult: boolean }) {
    const query = searchQuery.trim();
    if (!query) {
      searchResults = [];
      return;
    }

    activeSearchRequest?.abort();
    const request = new AbortController();
    activeSearchRequest = request;
    searchingAddress = true;
    error = '';

    try {
      const results = await searchAddresses(query, request.signal);
      if (activeSearchRequest !== request) return;

      searchResults = results;
      if (!results.length) {
        status = 'Geen adres gevonden.';
        return;
      }

      if (focusFirstResult) {
        focusAddress(results[0]);
      }
    } catch (searchError) {
      if (searchError instanceof DOMException && searchError.name === 'AbortError') return;
      error = searchError instanceof Error ? searchError.message : 'Onbekende fout bij adreszoeken.';
    } finally {
      if (activeSearchRequest === request) searchingAddress = false;
    }
  }

  function focusAddress(result: AddressSearchResult) {
    perceelMap?.zoomToCoordinates(result.longitude, result.latitude, 17);
    searchQuery = result.label;
    searchResults = [];
    detailsOpen = false;
    status = `Kaart verplaatst naar ${result.label}.`;
  }

  onMount(() => {
    perceelMap = createPerceelMap(mapElement, {
      onEmptySelection: clearSelection,
      onFeatureSelected: selectFeature,
      onMoveEnd: scheduleLoad
    });

    return () => {
      activeRequest?.abort();
      activeSearchRequest?.abort();
      window.clearTimeout(loadTimer);
      window.clearTimeout(searchTimer);
      perceelMap?.destroy();
    };
  });
</script>

<main class="shell" class:has-details={showDetails}>
  <section class="map-region" aria-label="Kadastrale kaart">
    <div bind:this={mapElement} class="map"></div>
    <div
      class="toolbar"
      aria-label="Kaartacties"
      role="toolbar"
      tabindex="-1"
      on:pointerdown|stopPropagation
      on:click|stopPropagation
      on:keydown|stopPropagation
    >
      <form class="search-box" aria-label="Adres zoeken" on:submit|preventDefault={searchAddress}>
        <input
          type="search"
          bind:value={searchQuery}
          on:input={scheduleAddressSearch}
          placeholder="Zoek adres of plaats"
          aria-label="Adres of plaats"
        />
        <button type="submit" disabled={searchingAddress}>
          {searchingAddress ? 'Zoeken...' : 'Zoek'}
        </button>
      </form>
      <button type="button" on:click={zoomToNetherlands}>Nederland</button>
      <button type="button" on:click={useLocation}>Mijn locatie</button>
    </div>
    {#if hasSelection}
      <button
        type="button"
        class="details-toggle"
        class:closed={!detailsOpen}
        aria-label={detailsOpen ? 'Verberg details' : 'Toon details'}
        title={detailsOpen ? 'Verberg details' : 'Toon details'}
        on:pointerdown|stopPropagation
        on:click|stopPropagation={toggleDetails}
      >
        ‹
      </button>
    {/if}
    {#if searchResults.length}
      <div
        class="search-results"
        aria-label="Zoekresultaten"
        role="listbox"
        tabindex="-1"
        on:pointerdown|stopPropagation
        on:click|stopPropagation
        on:keydown|stopPropagation
      >
        {#each searchResults as result (result.id)}
          <button type="button" on:click={() => focusAddress(result)}>
            <span>{result.label}</span>
            <small>{result.type}</small>
          </button>
        {/each}
      </div>
    {/if}
    <div class="status" class:loading>
      <span>{status}</span>
      {#if hasSelection}
        <strong>{selectedPercelen.length}</strong>
      {:else if featureCount}
        <strong>{featureCount}</strong>
      {/if}
    </div>
  </section>

  {#if showDetails && activePerceel}
  <aside class="details" aria-label="Perceeldetails">
    <header>
      <p class="eyebrow">Kadaster / PDOK</p>
      <h1>{selectedPercelen.length} geselecteerd</h1>
    </header>

    {#if error}
      <div class="alert">{error}</div>
    {/if}

    <section class="notice">
      <h2>Wie</h2>
      <p>{ownerNotice}</p>
    </section>

    <section class="selection-list">
      <h2>Selectie</h2>
      <div class="selected-grid">
        {#each selectedPercelen as perceel, index (perceel.key)}
          <button
            type="button"
            class:active-card={perceel.key === activePerceel.key}
            on:click={() => (activeSelectedKey = perceel.key)}
          >
            <span>{getPerceelTitle(perceel.properties, index)}</span>
            <small>{perceel.location.lon}, {perceel.location.lat}</small>
          </button>
        {/each}
      </div>
    </section>

    <section class="summary">
      <h2>{getPerceelTitle(activePerceel.properties, selectedPercelen.indexOf(activePerceel))}</h2>
      <dl>
        <div>
          <dt>Longitude</dt>
          <dd>{activePerceel.location.lon}</dd>
        </div>
        <div>
          <dt>Latitude</dt>
          <dd>{activePerceel.location.lat}</dd>
        </div>
      </dl>

      {#if getReadableDataEntries(activePerceel.properties).length}
        <dl class="readable-data">
          {#each getReadableDataEntries(activePerceel.properties) as [key, value]}
            <div>
              <dt>{key}</dt>
              <dd>{formatPropertyValue(value)}</dd>
            </div>
          {/each}
        </dl>
      {/if}
    </section>

    {#if selectedPercelen.length > 1}
      <section class="comparison">
        <h2>Leesbaar overzicht</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Perceel</th>
                <th>Kerngegevens</th>
              </tr>
            </thead>
            <tbody>
              {#each selectedPercelen as perceel, index (perceel.key)}
                <tr>
                  <th>{getPerceelTitle(perceel.properties, index)}</th>
                  <td>
                    <dl class="compact-list">
                      {#each getSummaryEntries(perceel.properties) as [key, value]}
                        <div>
                          <dt>{key}</dt>
                          <dd>{formatPropertyValue(value)}</dd>
                        </div>
                      {/each}
                    </dl>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    {/if}

    <section class="all-data">
      <h2>Alle beschikbare data</h2>
      <div class="table-wrap">
        <table>
          <tbody>
            {#each getPropertyEntries(activePerceel.properties) as [key, value]}
              <tr>
                <th>{key}</th>
                <td><pre>{formatPropertyValue(value)}</pre></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </aside>
  {/if}
</main>
