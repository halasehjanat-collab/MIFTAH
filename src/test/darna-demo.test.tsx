import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Photo } from '@/components/darna-image';
import { photos, properties, neighborhoods, emptyFilters, filterProperties, parseRequest, type PropertyType } from '@/lib/darna-data';

describe('MIFTAH demo interactions', () => {
  it('turns a failed image into the neutral placeholder', () => {
    render(<Photo src="/images/missing-demo-image.jpg" alt="Demo listing" />);
    const image = screen.getByRole('img', { name: 'Demo listing' });

    expect(image).toHaveAttribute('src', '/images/missing-demo-image.jpg');
    fireEvent.error(image);
    expect(image).toHaveAttribute('src', photos.placeholder);
  });

  it('parses the assistant sample request and returns the matching demo listing', () => {
    const parsed = parseRequest('Rent a two-bedroom apartment under ₪5,000 with an elevator and parking.');
    const matches = filterProperties(properties, { ...emptyFilters, ...parsed });

    expect(parsed).toMatchObject({ operation: 'rent', type: 'apartment', max: 5000, rooms: 2 });
    expect(parsed.amenities).toEqual(expect.arrayContaining(['elevator', 'parking']));
    expect(matches.map(property => property.id)).toContain('d4');
  });

  it('provides a demo listing for every selectable property type', () => {
    const types: PropertyType[] = ['apartment', 'house', 'studio', 'shop', 'warehouse', 'office', 'restaurant', 'commercial-building', 'land'];

    for (const type of types) {
      expect(filterProperties(properties, { ...emptyFilters, type })).not.toHaveLength(0);
    }
  });

  it('treats missing licensing evidence as unknown and filters advertiser claims without implying verification', () => {
    const claimed = { ...properties[0]!, licenseStatus: 'licensed' as const };
    expect(filterProperties([properties[1]!], { ...emptyFilters, license: 'unknown' })).toHaveLength(1);
    expect(filterProperties([claimed], { ...emptyFilters, license: 'licensed' })).toEqual([claimed]);
    expect(claimed.licenseStatus).toBe('licensed');
  });

  it('includes the requested Jerusalem neighborhoods with mapped centers and photos', () => {
    const imageByNeighborhood = {
      'jabal-al-mukabbir': '/images/neighborhood-jabal-al-mukabbir.jpg',
      'sur-baher': '/images/neighborhood-sur-baher.jpg',
      'kafr-aqab': '/images/neighborhood-kafr-aqab.jpg',
      'al-issawiya': '/images/neighborhood-al-issawiya.jpg',
    };

    for (const [id, image] of Object.entries(imageByNeighborhood)) {
      const neighborhood = neighborhoods.find(item => item.id === id);
      expect(neighborhood?.center.lat).toBeGreaterThan(31.6);
      expect(neighborhood?.center.lng).toBeGreaterThan(35.1);
      expect(neighborhood?.image).toBe(image);
    }
  });
});
