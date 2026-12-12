package com.altyo.healthconnect

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.*
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.Instant

/**
 * Pont Android Health Connect : agrège automatiquement les montres connectées
 * via leurs apps compagnons Android (Samsung Health, Zepp/Amazfit, Mi Fitness,
 * Huawei Health, Wear OS / Pixel Watch, Garmin, Coros, Polar, Suunto).
 */
class HealthConnectBridge(private val context: Context) {

    val client: HealthConnectClient by lazy { HealthConnectClient.getOrCreate(context) }

    val requiredPermissions = setOf(
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class),
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(OxygenSaturationRecord::class)
    )

    suspend fun readRecentExercises(start: Instant, end: Instant): List<Map<String, Any?>> {
        val response = client.readRecords(
            ReadRecordsRequest(
                recordType = ExerciseSessionRecord::class,
                timeRangeFilter = TimeRangeFilter.between(start, end)
            )
        )
        return response.records.map { session ->
            mapOf(
                "id" to "hc_${session.metadata.id}",
                "provider" to "health_connect",
                "originPackage" to session.metadata.dataOrigin.packageName,
                "sportType" to session.exerciseType,
                "title" to session.title,
                "startTime" to session.startTime.toString(),
                "endTime" to session.endTime.toString()
            )
        }
    }
}
