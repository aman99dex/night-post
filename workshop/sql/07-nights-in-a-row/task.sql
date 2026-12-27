SELECT lamp,
       MIN(night) AS first_night,
       MAX(night) AS last_night,
       COUNT(*) AS nights
FROM burning
GROUP BY lamp
ORDER BY lamp, first_night;
