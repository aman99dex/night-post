WITH once AS (
  SELECT DISTINCT lamp, night FROM burning
), named AS (
  SELECT lamp, night,
         CAST(substr(night, 9, 2) AS INTEGER) - ROW_NUMBER() OVER (PARTITION BY lamp ORDER BY night) AS stretch
  FROM once
)
SELECT lamp, MIN(night) AS first_night, MAX(night) AS last_night, COUNT(*) AS nights
FROM named
GROUP BY lamp, stretch
ORDER BY lamp, first_night;
