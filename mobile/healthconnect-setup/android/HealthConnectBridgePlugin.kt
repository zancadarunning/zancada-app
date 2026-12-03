// HealthConnectBridgePlugin.kt
//
// Plugin LOCAL de Capacitor (vive directo en este proyecto de Android Studio, no es
// un paquete de npm instalado aparte). Le da a app.js acceso a Health Connect: cualquier
// entrenamiento que haya llegado ahí (Huawei Health, Samsung Health, Garmin Connect,
// y en general cualquier app de reloj que soporte Health Connect) aparece solo en
// Zancada sin necesitar una conexión propia por marca como Strava/Polar/Wahoo.
//
// A diferencia de esas tres, acá NO hay backend/OAuth de por medio: todo pasa en el
// propio teléfono. app.js le pide los ejercicios a este plugin, los convierte a
// runs (mismo formato que activityToRun() del lado de Strava/Polar, pero
// client-side) y los mergea en state.runs como cualquier otro cambio local, antes de
// persist().
//
// DÓNDE VA: android/app/src/main/java/org/zancada/app/HealthConnectBridgePlugin.kt
// (mismo paquete que MainActivity -- si cambiaste el appId en capacitor.config.json,
// usá ese paquete en vez de org.zancada.app acá y en el manifest.)
//
// Dependencia nueva en android/app/build.gradle (bloque dependencies):
//   implementation "androidx.health.connect:connect-client:1.0.0-alpha11"
// (NO uses una versión más nueva sin más: 1.1.0 estable exige compileSdk 36+/AGP
// 8.9+, y 1.2.0-alpha06 exige compileSdk 37+/AGP 9.1+ -- este proyecto usa compileSdk
// 34/AGP 8.2.1 (ver mobile/android/variables.gradle), así que 1.0.0-alpha11 es la
// única versión de la serie que compila hoy sin subir todo ese toolchain. Confirmado
// con un build real: 1.1.0 falla en este proyecto tal cual está.)
//
// Ya compilado y probado en un dispositivo Android 9 real (incluye el fix de
// handlePermissionResult() más abajo, que evita un crash de la app entera). Además
// de este archivo, Health Connect NECESITA una PermissionsRationaleActivity
// declarada en el manifest -- ver PermissionsRationaleActivity.kt y
// AndroidManifest-snippet.xml en esta misma carpeta. Sin eso, la pantalla de
// permisos de Health Connect falla en silencio (vuelve con "ningún permiso
// otorgado" sin mostrar ningún diálogo).

package org.zancada.app

import android.content.Context
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.contracts.ExerciseRouteRequestContract
import androidx.health.connect.client.aggregate.AggregationResult
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseRoute
import androidx.health.connect.client.records.ExerciseRouteResult
import androidx.health.connect.client.records.ExerciseSegment
import androidx.health.connect.client.records.PowerRecord
import androidx.health.connect.client.records.SpeedRecord
import androidx.health.connect.client.records.StepsCadenceRecord
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.records.ElevationGainedRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.lifecycle.lifecycleScope
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.time.Duration

// Deportes de Health Connect que contamos como "carrera" -- mismo criterio de
// substring que ya usa isRunningSport() del lado de Polar (api/_lib/polar-activity-helpers.js),
// para no perder sesiones etiquetadas como trail running, treadmill running, etc.
private val RUNNING_EXERCISE_TYPES = setOf(
    ExerciseSessionRecord.EXERCISE_TYPE_RUNNING,
    ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL
)

@CapacitorPlugin(name = "HealthConnectBridge")
class HealthConnectBridgePlugin : Plugin() {

    // Obligatorios: sin estos tres no hay carrera. Los opcionales (desnivel, calorías y pasos para la
    // cadencia) se piden en el mismo diálogo, pero si la persona no los da la carrera se importa igual,
    // sin esos datos. Quien ya había conectado Health Connect antes solo tiene los tres obligatorios y
    // sigue funcionando: nunca se le exige un permiso nuevo.
    private val requiredPermissions = setOf(
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class)
    )
    private val optionalPermissions = setOf(
        HealthPermission.getReadPermission(ElevationGainedRecord::class),
        HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(SpeedRecord::class),
        HealthPermission.getReadPermission(PowerRecord::class)
    )
    // El recorrido GPS (READ_EXERCISE_ROUTES) NO se puede pedir en este diálogo: Android solo lo da desde sus
    // Ajustes o con el diálogo por carrera de requestRoute(), más abajo.
    private val permissions = requiredPermissions + optionalPermissions

    private fun client(): HealthConnectClient? {
        val status = HealthConnectClient.getSdkStatus(context)
        if (status != HealthConnectClient.SDK_AVAILABLE) return null
        return HealthConnectClient.getOrCreate(context)
    }

    // Le dice a app.js si Health Connect está instalado en este teléfono -- si no lo
    // está (SDK_UNAVAILABLE) o necesita una actualización (SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED),
    // la app no debería ni mostrar el botón de conectar.
    @PluginMethod
    fun checkAvailability(call: PluginCall) {
        val status = HealthConnectClient.getSdkStatus(context)
        val result = JSObject()
        result.put("available", status == HealthConnectClient.SDK_AVAILABLE)
        call.resolve(result)
    }

    // "override" porque Plugin ya declara requestPermissions() para el sistema de permisos
    // en tiempo de ejecución de Android -- acá lo reusamos con otro propósito (el flujo de
    // permisos propio de Health Connect, vía ActivityResultContract, no vía
    // ActivityCompat.requestPermissions), así que no interfiere con ese mecanismo de Capacitor.
    @PluginMethod
    override fun requestPermissions(call: PluginCall) {
        val hc = client()
        if (hc == null) { call.reject("Health Connect no está disponible en este dispositivo"); return }
        saveCall(call)
        val intent = PermissionController.createRequestPermissionResultContract().createIntent(context, permissions)
        startActivityForResult(call, intent, "handlePermissionResult")
    }

    // Capacitor SIEMPRE invoca un método @ActivityCallback con 2 argumentos (el PluginCall
    // guardado y el ActivityResult de la actividad que se lanzó con startActivityForResult) --
    // ver Plugin.triggerActivityCallback() en @capacitor/android. Esta firma tenía solo el
    // primero: java.lang.IllegalArgumentException: Wrong number of arguments; expected 1, got 2,
    // que Capacitor no atrapa (usa reflection sin try/catch para esa invocación puntual) y
    // tira la app entera abajo -- confirmado en un dispositivo real, la app se cerraba de
    // golpe apenas se tocaba "Conectar con Health Connect" y se respondía el permiso nativo.
    // No hace falta usar `result` para nada acá (igual que en el resto de este método, lo único
    // que importa es volver a preguntarle a Health Connect qué permisos quedaron otorgados).
    @ActivityCallback
    private fun handlePermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        activity.lifecycleScope.launch {
            val hc = client()
            val granted = hc?.permissionController?.getGrantedPermissions() ?: emptySet()
            val result = JSObject()
            result.put("granted", granted.containsAll(requiredPermissions))
            call.resolve(result)
        }
    }

    // Trae las sesiones de running de los últimos 30 días (mismo rango que usamos
    // para el primer sync de Strava/Polar) y, para cada una, agrega distancia y
    // frecuencia cardíaca promedio/máxima en esa ventana de tiempo puntual -- Health
    // Connect no trae esos totales sueltos en el propio ExerciseSessionRecord, hay
    // que pedirlos aparte con una AggregateRequest acotada al horario exacto de la
    // sesión.
    @PluginMethod
    fun readExercises(call: PluginCall) {
        val hc = client()
        if (hc == null) { call.reject("Health Connect no está disponible en este dispositivo"); return }
        activity.lifecycleScope.launch {
            try {
                // Health Connect puede haber revocado los permisos (por ejemplo tras actualizar desde una versión muy vieja de la app): leer fallaría con SecurityException y la app
                // seguiría diciendo "Conectado". Se avisa a app.js para que ofrezca volver a darlos.
                val granted = hc.permissionController.getGrantedPermissions()
                if (!granted.containsAll(requiredPermissions)) {
                    val lost = JSObject()
                    lost.put("exercises", JSArray())
                    lost.put("morePermissions", true)
                    lost.put("permissionsLost", true)
                    call.resolve(lost)
                    return@launch
                }
                val since = Instant.now().minus(30, ChronoUnit.DAYS)
                val sessions = hc.readRecords(
                    ReadRecordsRequest(
                        recordType = ExerciseSessionRecord::class,
                        timeRangeFilter = TimeRangeFilter.after(since)
                    )
                ).records.filter { it.exerciseType in RUNNING_EXERCISE_TYPES }

                val canElevation = granted.contains(HealthPermission.getReadPermission(ElevationGainedRecord::class))
                val canCalories = granted.contains(HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class))
                val canSteps = granted.contains(HealthPermission.getReadPermission(StepsRecord::class))
                val canActive = granted.contains(HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class))
                val canSpeed = granted.contains(HealthPermission.getReadPermission(SpeedRecord::class))
                val canPower = granted.contains(HealthPermission.getReadPermission(PowerRecord::class))
                val out = JSArray()
                for (session in sessions) {
                    val range = TimeRangeFilter.between(session.startTime, session.endTime)
                    val metrics = mutableSetOf(
                        DistanceRecord.DISTANCE_TOTAL,
                        HeartRateRecord.BPM_AVG,
                        HeartRateRecord.BPM_MAX
                    )
                    if (canElevation) metrics.add(ElevationGainedRecord.ELEVATION_GAINED_TOTAL)
                    if (canCalories) metrics.add(TotalCaloriesBurnedRecord.ENERGY_TOTAL)
                    if (canSteps) metrics.add(StepsRecord.COUNT_TOTAL)
                    if (canActive) metrics.add(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)
                    if (canPower) { metrics.add(PowerRecord.POWER_AVG); metrics.add(PowerRecord.POWER_MAX) }
                    val agg: AggregationResult = hc.aggregate(
                        AggregateRequest(metrics = metrics, timeRangeFilter = range)
                    )
                    val item = JSObject()
                    item.put("id", session.metadata.id)
                    item.put("startTime", session.startTime.toString())
                    item.put("endTime", session.endTime.toString())
                    item.put("durationSec", java.time.Duration.between(session.startTime, session.endTime).seconds)
                    item.put("distanceMeters", agg[DistanceRecord.DISTANCE_TOTAL]?.inMeters ?: 0.0)
                    item.put("avgHr", agg[HeartRateRecord.BPM_AVG])
                    item.put("maxHr", agg[HeartRateRecord.BPM_MAX])
                    val durationMin = java.time.Duration.between(session.startTime, session.endTime).seconds / 60.0
                    if (canElevation) item.put("elevationGainMeters", agg[ElevationGainedRecord.ELEVATION_GAINED_TOTAL]?.inMeters)
                    // calorías: el total de la sesión; hay relojes que solo escriben las "activas"
                    val totalKcal = if (canCalories) agg[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.inKilocalories else null
                    val activeKcal = if (canActive) agg[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories else null
                    (totalKcal ?: activeKcal)?.let { item.put("calories", it) }
                    if (canPower) {
                        agg[PowerRecord.POWER_AVG]?.let { item.put("avgPower", it.inWatts) }
                        agg[PowerRecord.POWER_MAX]?.let { item.put("maxPower", it.inWatts) }
                    }
                    // nombre, app y reloj de origen, y pausas
                    session.title?.let { item.put("title", it) }
                    val origin = session.metadata.dataOrigin
                    item.put("originPackage", origin.packageName)
                    session.metadata.device?.let { d -> item.put("deviceMaker", d.manufacturer ?: ""); item.put("deviceModel", d.model ?: "") }
                    val pauses = JSArray()
                    for (seg in session.segments) {
                        if (seg.segmentType != ExerciseSegment.EXERCISE_SEGMENT_TYPE_PAUSE) continue
                        val p = JSArray()
                        p.put(Duration.between(session.startTime, seg.startTime).seconds)
                        p.put(Duration.between(session.startTime, seg.endTime).seconds)
                        pauses.put(p)
                    }
                    item.put("pauses", pauses)
                    // recorrido GPS: "ok" viene incluido; "consent" = existe pero hay que pedirlo (requestRoute); "none" = el reloj no lo escribió
                    when (val rr = session.exerciseRouteResult) {
                        is ExerciseRouteResult.Data -> { item.put("routeState", "ok"); putRoute(item, rr.exerciseRoute, session.startTime) }
                        is ExerciseRouteResult.ConsentRequired -> item.put("routeState", "consent")
                        else -> item.put("routeState", "none")
                    }
                    // series de la MISMA app que escribió la carrera: si el teléfono y el reloj escriben la misma distancia, sumar las dos la duplicaba
                    val own = setOf(origin)
                    // cadencia: pasos por minuto de la sesión; si el reloj registró la cadencia en sí, esa es mejor
                    val steps = if (canSteps) agg[StepsRecord.COUNT_TOTAL] else null
                    if (steps != null && steps > 0 && durationMin > 0) item.put("avgCadence", steps / durationMin)
                    if (canSteps) try {
                        val (cT, cV) = readCadenceSeries(hc, session.startTime, session.endTime, own)
                        if (cV.isNotEmpty()) item.put("avgCadence", cV.average())
                        putSeries(item, "cadT", cT, "cadV", cV)
                    } catch (e: Exception) { /* sin serie de cadencia */ }
                    if (canSpeed) try {
                        val (sT, sV) = readSpeedSeries(hc, session.startTime, session.endTime, own)
                        putSeries(item, "spT", sT, "spMps", sV)
                    } catch (e: Exception) { /* sin serie de velocidad */ }
                    try {
                        val (hrT, hrB) = readHrSeries(hc, session.startTime, session.endTime, own)
                        if (hrT.size >= 10) {
                            val st = strideFor(hrT.size, 360)
                            val a = JSArray(); val b = JSArray()
                            var i = 0
                            while (i < hrT.size) { a.put(hrT[i]); b.put(hrB[i]); i += st }
                            item.put("hrT", a); item.put("hrBpm", b)
                        }
                    } catch (e: Exception) { /* sin serie de pulso: se importa igual */ }
                    try {
                        val (dT, dM) = readDistanceSeries(hc, session.startTime, session.endTime, own)
                        if (dT.size >= 10) {
                            val st = strideFor(dT.size, 360)
                            val a = JSArray(); val b = JSArray()
                            var i = 0
                            while (i < dT.size) { a.put(dT[i]); b.put(dM[i]); i += st }
                            // el último punto (distancia total) siempre entra, aunque el salto lo salte
                            if ((dT.size - 1) % st != 0) { a.put(dT[dT.size - 1]); b.put(dM[dM.size - 1]) }
                            item.put("distT", a); item.put("distM", b)
                        }
                    } catch (e: Exception) { /* sin serie de distancia: se importa igual */ }
                    out.put(item)
                }
                val result = JSObject()
                result.put("exercises", out)
                // quien conectó antes de que se sumaran datos tiene permisos sin dar: la app le ofrece darlos
                result.put("morePermissions", !granted.containsAll(optionalPermissions))
                call.resolve(result)
            } catch (e: Exception) {
                android.util.Log.e("ZancadaHC", "readExercises falló", e)
                call.reject("Error leyendo Health Connect: ${e.message}", e)
            }
        }
    }

    // Series por sesión (pulso y distancia acumulada en el tiempo), para que la app pueda mostrar la curva de pulso y de ritmo y leer la carrera por tramos (calentamiento / principal / vuelta a la calma)
    // aunque el reloj no escriba la ruta GPS. Todo es opcional: si algo falla o el reloj no escribió esos registros, la carrera se importa igual con el resumen de siempre.
    // Se achican a ~360 puntos por serie (tiempo en segundos desde el inicio de la sesión) para no inflar lo que se guarda.
    private fun strideFor(n: Int, max: Int): Int = if (n <= max) 1 else (n + max - 1) / max

    // Recorrido a ~900 puntos (el mismo tope que el resto de la app), en listas paralelas: segundos desde el inicio, latitud, longitud y altitud (null si no viene).
    private fun putRoute(item: JSObject, route: ExerciseRoute, start: Instant) {
        val locs = route.route.sortedBy { it.time }
        if (locs.size < 2) return
        val st = strideFor(locs.size, 900)
        val t = JSArray(); val lat = JSArray(); val lon = JSArray(); val alt = JSArray()
        fun add(l: ExerciseRoute.Location) {
            t.put(Duration.between(start, l.time).seconds)
            lat.put(l.latitude)
            lon.put(l.longitude)
            val a = l.altitude
            alt.put(if (a != null) a.inMeters else org.json.JSONObject.NULL)
        }
        var i = 0
        while (i < locs.size) { add(locs[i]); i += st }
        if ((locs.size - 1) % st != 0) add(locs[locs.size - 1])
        item.put("rT", t); item.put("rLat", lat); item.put("rLon", lon); item.put("rAlt", alt)
    }

    private fun putSeries(item: JSObject, tKey: String, t: List<Long>, vKey: String, v: List<Double>) {
        if (t.size < 10) return
        val st = strideFor(t.size, 360)
        val a = JSArray(); val b = JSArray()
        var i = 0
        while (i < t.size) { a.put(t[i]); b.put(v[i]); i += st }
        item.put(tKey, a); item.put(vKey, b)
    }

    private suspend fun readSpeedSeries(hc: HealthConnectClient, start: Instant, end: Instant, own: Set<DataOrigin>): Pair<List<Long>, List<Double>> {
        val ts = ArrayList<Long>()
        val v = ArrayList<Double>()
        var token: String? = null
        var pages = 0
        do {
            val resp = hc.readRecords(
                ReadRecordsRequest(recordType = SpeedRecord::class, timeRangeFilter = TimeRangeFilter.between(start, end), dataOriginFilter = own, pageToken = token)
            )
            for (rec in resp.records) for (s in rec.samples) {
                val t = Duration.between(start, s.time).seconds
                if (t >= 0) { ts.add(t); v.add(s.speed.inMetersPerSecond) }
            }
            token = resp.pageToken
            pages++
        } while (!token.isNullOrEmpty() && pages < 20)
        return Pair(ts, v)
    }

    private suspend fun readCadenceSeries(hc: HealthConnectClient, start: Instant, end: Instant, own: Set<DataOrigin>): Pair<List<Long>, List<Double>> {
        val ts = ArrayList<Long>()
        val v = ArrayList<Double>()
        var token: String? = null
        var pages = 0
        do {
            val resp = hc.readRecords(
                ReadRecordsRequest(recordType = StepsCadenceRecord::class, timeRangeFilter = TimeRangeFilter.between(start, end), dataOriginFilter = own, pageToken = token)
            )
            for (rec in resp.records) for (s in rec.samples) {
                val t = Duration.between(start, s.time).seconds
                if (t >= 0 && s.rate > 0) { ts.add(t); v.add(s.rate) }
            }
            token = resp.pageToken
            pages++
        } while (!token.isNullOrEmpty() && pages < 20)
        return Pair(ts, v)
    }

    // Pide el recorrido de UNA carrera: Android muestra su propio diálogo (la persona puede decir que no).
    private var routeSessionStart: Instant? = null

    @PluginMethod
    fun requestRoute(call: PluginCall) {
        val hc = client()
        if (hc == null) { call.reject("Health Connect no está disponible en este dispositivo"); return }
        val id = call.getString("id")
        if (id.isNullOrEmpty()) { call.reject("Falta la carrera"); return }
        activity.lifecycleScope.launch {
            try {
                val session = hc.readRecord(ExerciseSessionRecord::class, id).record
                when (val rr = session.exerciseRouteResult) {
                    is ExerciseRouteResult.Data -> {
                        val item = JSObject()
                        item.put("routeState", "ok"); putRoute(item, rr.exerciseRoute, session.startTime)
                        call.resolve(item)
                    }
                    is ExerciseRouteResult.ConsentRequired -> {
                        routeSessionStart = session.startTime
                        saveCall(call)
                        startActivityForResult(call, ExerciseRouteRequestContract().createIntent(context, id), "handleRouteResult")
                    }
                    else -> { val item = JSObject(); item.put("routeState", "none"); call.resolve(item) }
                }
            } catch (e: Exception) {
                call.reject("Error leyendo el recorrido: ${e.message}", e)
            }
        }
    }

    @ActivityCallback
    private fun handleRouteResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        try {
            val route = ExerciseRouteRequestContract().parseResult(result.resultCode, result.data)
            val start = routeSessionStart
            val item = JSObject()
            if (route == null || start == null) item.put("routeState", "denied")
            else { item.put("routeState", "ok"); putRoute(item, route, start) }
            call.resolve(item)
        } catch (e: Exception) {
            call.reject("Error leyendo el recorrido: ${e.message}", e)
        }
    }

    private suspend fun readHrSeries(hc: HealthConnectClient, start: Instant, end: Instant, own: Set<DataOrigin>): Pair<List<Long>, List<Long>> {
        val ts = ArrayList<Long>()
        val bpm = ArrayList<Long>()
        var token: String? = null
        var pages = 0
        do {
            val resp = hc.readRecords(
                ReadRecordsRequest(
                    recordType = HeartRateRecord::class,
                    timeRangeFilter = TimeRangeFilter.between(start, end),
                    dataOriginFilter = own,
                    pageToken = token
                )
            )
            for (rec in resp.records) {
                for (s in rec.samples) {
                    val t = Duration.between(start, s.time).seconds
                    if (t >= 0) { ts.add(t); bpm.add(s.beatsPerMinute) }
                }
            }
            token = resp.pageToken
            pages++
        } while (!token.isNullOrEmpty() && pages < 20)
        return Pair(ts, bpm)
    }

    private suspend fun readDistanceSeries(hc: HealthConnectClient, start: Instant, end: Instant, own: Set<DataOrigin>): Pair<List<Long>, List<Double>> {
        val recs = ArrayList<DistanceRecord>()
        var token: String? = null
        var pages = 0
        do {
            val resp = hc.readRecords(
                ReadRecordsRequest(
                    recordType = DistanceRecord::class,
                    timeRangeFilter = TimeRangeFilter.between(start, end),
                    dataOriginFilter = own,
                    pageToken = token
                )
            )
            recs.addAll(resp.records)
            token = resp.pageToken
            pages++
        } while (!token.isNullOrEmpty() && pages < 20)
        recs.sortBy { it.endTime }
        val ts = ArrayList<Long>()
        val cum = ArrayList<Double>()
        var total = 0.0
        for (r in recs) {
            total += r.distance.inMeters
            val t = Duration.between(start, r.endTime).seconds
            if (t >= 0) { ts.add(t); cum.add(total) }
        }
        return Pair(ts, cum)
    }

    // "Desconectar" del lado de Health Connect es revocar el permiso que le dimos a
    // Zancada -- a diferencia de Strava/Polar no hay un token guardado en un
    // servidor que borrar, todo el permiso vive en el propio sistema operativo.
    @PluginMethod
    fun disconnect(call: PluginCall) {
        val hc = client()
        if (hc == null) { call.resolve(); return }
        activity.lifecycleScope.launch {
            try { hc.permissionController.revokeAllPermissions() } catch (e: Exception) { /* no-op */ }
            call.resolve()
        }
    }
}
