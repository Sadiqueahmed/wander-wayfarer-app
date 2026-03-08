CREATE OR REPLACE FUNCTION public.nearby_destinations(
  _destination_id uuid,
  _radius_km double precision DEFAULT 50
)
RETURNS SETOF destinations
LANGUAGE sql
STABLE
AS $$
  SELECT d.*
  FROM destinations d
  WHERE d.id != _destination_id
    AND d.coordinates IS NOT NULL
    AND (
      SELECT dd.coordinates FROM destinations dd WHERE dd.id = _destination_id
    ) IS NOT NULL
    AND (
      -- Haversine approximation using point fields
      -- point is stored as (lng, lat)
      6371 * acos(
        LEAST(1.0, GREATEST(-1.0,
          cos(radians(d.coordinates[1])) * cos(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id = _destination_id)))
          * cos(radians((SELECT dd.coordinates[0] FROM destinations dd WHERE dd.id = _destination_id)) - radians(d.coordinates[0]))
          + sin(radians(d.coordinates[1])) * sin(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id = _destination_id)))
        ))
      ) <= _radius_km
    )
  ORDER BY
    6371 * acos(
      LEAST(1.0, GREATEST(-1.0,
        cos(radians(d.coordinates[1])) * cos(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id = _destination_id)))
        * cos(radians((SELECT dd.coordinates[0] FROM destinations dd WHERE dd.id = _destination_id)) - radians(d.coordinates[0]))
        + sin(radians(d.coordinates[1])) * sin(radians((SELECT dd.coordinates[1] FROM destinations dd WHERE dd.id = _destination_id)))
      ))
    )
  LIMIT 6;
$$;