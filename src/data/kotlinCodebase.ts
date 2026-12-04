export interface KotlinDeliverableFile {
  id: string;
  filename: string;
  relativePath: string;
  layer: string;
  description: string;
  language: 'kotlin' | 'xml';
  code: string;
}

export const KOTLIN_DELIVERABLE_FILES: KotlinDeliverableFile[] = [
  {
    id: 'build_gradle',
    filename: 'build.gradle.kts',
    relativePath: 'app/build.gradle.kts',
    layer: '1. Gradle Build & Dependencies',
    description: 'App-level Gradle configuration with Room SQLite KSP, Ktor CIO Embedded HTTP Server, Kotlinx Serialization, and Jetpack Compose Material 3.',
    language: 'kotlin',
    code: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
    id("com.google.devtools.ksp")
}

android {
    namespace = "com.edgespend.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.edgespend.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
            excludes += "/META-INF/INDEX.LIST"
            excludes += "/META-INF/io.netty.*"
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.10.01")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    // Core Android & Lifecycle
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.activity:activity-compose:1.9.3")

    // Jetpack Compose Material 3
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    // Room Local SQLite Database (Deterministic Storage & Exact SQL Math)
    val roomVersion = "2.6.1"
    implementation("androidx.room:room-runtime:\$roomVersion")
    implementation("androidx.room:room-ktx:\$roomVersion")
    ksp("androidx.room:room-compiler:\$roomVersion")

    // Embedded Ktor CIO Server (Bound strictly to 127.0.0.1:8765 for MCP)
    val ktorVersion = "2.3.12"
    implementation("io.ktor:ktor-server-core:\$ktorVersion")
    implementation("io.ktor:ktor-server-cio:\$ktorVersion")
    implementation("io.ktor:ktor-server-content-negotiation:\$ktorVersion")
    implementation("io.ktor:ktor-serialization-kotlinx-json:\$ktorVersion")

    // Kotlinx Serialization & Coroutines
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.7.3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    // Unit Testing
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.9.0")
}`
  },
  {
    id: 'android_manifest',
    filename: 'AndroidManifest.xml',
    relativePath: 'app/src/main/AndroidManifest.xml',
    layer: '2. Zero-Cloud Security & Manifest',
    description: 'Declares NotificationListenerService for UPI/bank capture, ForegroundService for Ktor MCP server, and locks network traffic via network_security_config.',
    language: 'xml',
    code: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!--
      ZERO-CLOUD GUARANTEE:
      INTERNET is required by Android socket APIs to bind ServerSocket on 127.0.0.1:8765.
      All external traffic is strictly blocked via @xml/network_security_config and
      Ktor CIO host binding strictly set to host = "127.0.0.1".
    -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <application
        android:allowBackup="false"
        android:dataExtractionRules="@xml/data_extraction_rules"
        android:fullBackupContent="false"
        android:icon="@mipmap/ic_launcher"
        android:label="EdgeSpend"
        android:networkSecurityConfig="@xml/network_security_config"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.EdgeSpend"
        android:usesCleartextTraffic="false"
        tools:targetApi="35">

        <activity
            android:name=".ui.MainActivity"
            android:exported="true"
            android:theme="@style/Theme.EdgeSpend">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Automated UPI & Bank Charge Notification Capture Service -->
        <service
            android:name=".service.ExpenseNotificationListener"
            android:exported="true"
            android:label="EdgeSpend UPI &amp; Bank Charge Listener"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
            <intent-filter>
                <action android:name="android.service.notification.NotificationListenerService" />
            </intent-filter>
        </service>

        <!-- Localhost 127.0.0.1:8765 Embedded Ktor CIO MCP Foreground Service -->
        <service
            android:name=".mcp.McpServerService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="dataSync" />

    </application>

</manifest>`
  },
  {
    id: 'network_security_config',
    filename: 'network_security_config.xml',
    relativePath: 'app/src/main/res/xml/network_security_config.xml',
    layer: '2. Zero-Cloud Security & Manifest',
    description: 'Enforces cleartext HTTP strictly on loopback 127.0.0.1 and localhost while denying cleartext and untrusted certificates everywhere else.',
    language: 'xml',
    code: `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <!-- Deny all cleartext traffic globally by default -->
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <!-- Empty trust anchors block external HTTPS connections -->
        </trust-anchors>
    </base-config>

    <!-- Permit local loopback 127.0.0.1 for Google AI Edge Gallery MCP sync -->
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">127.0.0.1</domain>
        <domain includeSubdomains="false">localhost</domain>
    </domain-config>
</network-security-config>`
  },
  {
    id: 'expense_entity',
    filename: 'ExpenseEntity.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/data/ExpenseEntity.kt',
    layer: '3. Room SQLite Database Layer',
    description: 'Room @Entity with unique index on deduplicationHash (amount + timestamp_minute + sourceApp) and fixed standard expense categories.',
    language: 'kotlin',
    code: `package com.edgespend.app.data

import androidx.room.ColumnInfo
import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey
import kotlinx.serialization.Serializable

/**
 * Fixed standard categories supported by EdgeSpend and exposed in the MCP JSON schema.
 */
object ExpenseCategories {
    const val UNCATEGORIZED = "Uncategorized"
    const val FOOD_AND_DINING = "Food & Dining"
    const val GROCERIES = "Groceries"
    const val TRANSPORT = "Transport"
    const val BILLS_AND_UTILITIES = "Bills & Utilities"
    const val SHOPPING = "Shopping"
    const val ENTERTAINMENT = "Entertainment"
    const val HEALTH = "Health"
    const val TRANSFERS = "Transfers"
    const val OTHER = "Other"

    val VALID_CATEGORIES: Set<String> = setOf(
        FOOD_AND_DINING,
        GROCERIES,
        TRANSPORT,
        BILLS_AND_UTILITIES,
        SHOPPING,
        ENTERTAINMENT,
        HEALTH,
        TRANSFERS,
        OTHER
    )

    val ALL_DISPLAY_CATEGORIES: List<String> = listOf(
        FOOD_AND_DINING,
        GROCERIES,
        TRANSPORT,
        BILLS_AND_UTILITIES,
        SHOPPING,
        ENTERTAINMENT,
        HEALTH,
        TRANSFERS,
        OTHER,
        UNCATEGORIZED
    )

    fun normalizeOrDefault(input: String): String {
        return VALID_CATEGORIES.firstOrNull { it.equals(input.trim(), ignoreCase = true) }
            ?: OTHER
    }
}

/**
 * Represents a single debit charge captured via NotificationListenerService or added manually.
 * Enforces a UNIQUE index on [deduplicationHash] so simultaneous SMS + UPI app notifications
 * within the same minute for the same amount and source are never double-counted.
 */
@Serializable
@Entity(
    tableName = "expenses",
    indices = [
        Index(value = ["deduplication_hash"], unique = true),
        Index(value = ["timestamp"]),
        Index(value = ["is_categorized"]),
        Index(value = ["category"])
    ]
)
data class ExpenseEntity(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0L,

    @ColumnInfo(name = "amount")
    val amount: Double,

    @ColumnInfo(name = "raw_merchant")
    val rawMerchant: String,

    @ColumnInfo(name = "clean_merchant_name")
    val cleanMerchantName: String? = null,

    @ColumnInfo(name = "category")
    val category: String = ExpenseCategories.UNCATEGORIZED,

    @ColumnInfo(name = "source_app")
    val sourceApp: String,

    @ColumnInfo(name = "timestamp")
    val timestamp: Long,

    @ColumnInfo(name = "is_categorized")
    val isCategorized: Boolean = false,

    @ColumnInfo(name = "deduplication_hash")
    val deduplicationHash: String
) {
    val displayMerchant: String
        get() = cleanMerchantName?.takeIf { it.isNotBlank() } ?: rawMerchant
}

/**
 * Projection returned by exact SQL GROUP BY queries in ExpenseDao.
 */
@Serializable
data class CategoryTotalProjection(
    @ColumnInfo(name = "category")
    val category: String,

    @ColumnInfo(name = "totalAmount")
    val totalAmount: Double,

    @ColumnInfo(name = "transactionCount")
    val transactionCount: Int
)`
  },
  {
    id: 'expense_dao',
    filename: 'ExpenseDao.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/data/ExpenseDao.kt',
    layer: '3. Room SQLite Database Layer',
    description: 'Deterministic SQL math DAO using SUM(), COUNT(), and GROUP BY category. Never delegates arithmetic to the LLM.',
    language: 'kotlin',
    code: `package com.edgespend.app.data

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
interface ExpenseDao {

    /**
     * Inserts a new charge. OnConflictStrategy.IGNORE guarantees that duplicate
     * notifications matching the same deduplication_hash are silently dropped.
     * @return Row ID or -1L if ignored due to duplicate hash.
     */
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertExpense(expense: ExpenseEntity): Long

    /**
     * Reactive stream of all expenses ordered newest first for Jetpack Compose UI.
     */
    @Query("SELECT * FROM expenses ORDER BY timestamp DESC")
    fun observeAllExpenses(): Flow<List<ExpenseEntity>>

    /**
     * Exact SQL SUM for a timeframe window [startTimeMillis, endTimeMillis].
     * COALESCE ensures 0.0 is returned when no rows match.
     */
    @Query(
        """
        SELECT COALESCE(SUM(amount), 0.0) 
        FROM expenses 
        WHERE timestamp >= :startTimeMillis AND timestamp <= :endTimeMillis
        """
    )
    fun observeTotalSpentBetween(startTimeMillis: Long, endTimeMillis: Long): Flow<Double>

    @Query(
        """
        SELECT COALESCE(SUM(amount), 0.0) 
        FROM expenses 
        WHERE timestamp >= :startTimeMillis AND timestamp <= :endTimeMillis
        """
    )
    suspend fun getTotalSpentBetween(startTimeMillis: Long, endTimeMillis: Long): Double

    @Query(
        """
        SELECT COUNT(*) 
        FROM expenses 
        WHERE timestamp >= :startTimeMillis AND timestamp <= :endTimeMillis
        """
    )
    suspend fun getTransactionCountBetween(startTimeMillis: Long, endTimeMillis: Long): Int

    /**
     * Exact SQL GROUP BY category breakdown for MCP tool \`get_expense_summary\`
     * and the Compose dashboard chart.
     */
    @Query(
        """
        SELECT 
            category AS category,
            COALESCE(SUM(amount), 0.0) AS totalAmount,
            COUNT(*) AS transactionCount
        FROM expenses
        WHERE timestamp >= :startTimeMillis AND timestamp <= :endTimeMillis
        GROUP BY category
        ORDER BY totalAmount DESC
        """
    )
    suspend fun getCategoryTotalsBetween(
        startTimeMillis: Long,
        endTimeMillis: Long
    ): List<CategoryTotalProjection>

    @Query(
        """
        SELECT 
            category AS category,
            COALESCE(SUM(amount), 0.0) AS totalAmount,
            COUNT(*) AS transactionCount
        FROM expenses
        WHERE timestamp >= :startTimeMillis AND timestamp <= :endTimeMillis
        GROUP BY category
        ORDER BY totalAmount DESC
        """
    )
    fun observeCategoryTotalsBetween(
        startTimeMillis: Long,
        endTimeMillis: Long
    ): Flow<List<CategoryTotalProjection>>

    /**
     * Fetches up to [limit] uncategorized charges for MCP tool \`get_uncategorized_charges\`.
     */
    @Query(
        """
        SELECT * FROM expenses
        WHERE is_categorized = 0
        ORDER BY timestamp DESC
        LIMIT :limit
        """
    )
    suspend fun getUncategorizedCharges(limit: Int = 20): List<ExpenseEntity>

    /**
     * Updates a single transaction's clean merchant name and category.
     */
    @Query(
        """
        UPDATE expenses
        SET clean_merchant_name = :cleanMerchantName,
            category = :category,
            is_categorized = 1
        WHERE id = :id
        """
    )
    suspend fun updateCategoryAndMerchant(
        id: Long,
        cleanMerchantName: String,
        category: String
    ): Int

    /**
     * Atomic batch update invoked by MCP tool \`batch_update_categories\`.
     */
    @Transaction
    suspend fun batchUpdateCategories(
        updates: List<Triple<Long, String, String>>
    ): Int {
        var updatedRows = 0
        for ((id, cleanName, rawCategory) in updates) {
            val normalizedCategory = ExpenseCategories.normalizeOrDefault(rawCategory)
            updatedRows += updateCategoryAndMerchant(
                id = id,
                cleanMerchantName = cleanName.trim(),
                category = normalizedCategory
            )
        }
        return updatedRows
    }
}`
  },
  {
    id: 'app_database',
    filename: 'AppDatabase.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/data/AppDatabase.kt',
    layer: '3. Room SQLite Database Layer',
    description: 'Thread-safe Room singleton configured with WAL (Write-Ahead Logging) mode for concurrent reading between Compose UI and Ktor CIO server.',
    language: 'kotlin',
    code: `package com.edgespend.app.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [ExpenseEntity::class],
    version = 1,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {

    abstract fun expenseDao(): ExpenseDao

    companion object {
        private const val DATABASE_NAME = "edgespend_offline_vault.db"

        @Volatile
        private var INSTANCE: AppDatabase? = null

        fun getInstance(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: buildDatabase(context.applicationContext).also {
                    INSTANCE = it
                }
            }
        }

        private fun buildDatabase(appContext: Context): AppDatabase {
            return Room.databaseBuilder(
                appContext,
                AppDatabase::class.java,
                DATABASE_NAME
            )
                .setJournalMode(JournalMode.WRITE_AHEAD_LOGGING)
                .fallbackToDestructiveMigration()
                .build()
        }
    }
}`
  },
  {
    id: 'expense_notification_listener',
    filename: 'ExpenseNotificationListener.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/service/ExpenseNotificationListener.kt',
    layer: '4. Deterministic Regex Charge Parser & Listener',
    description: 'Unit-testable ChargeRegexParser + NotificationListenerService filtering Indian UPI & bank packages, rejecting OTPs/credits, and generating SHA-256 deduplication hashes.',
    language: 'kotlin',
    code: `package com.edgespend.app.service

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.edgespend.app.data.AppDatabase
import com.edgespend.app.data.ExpenseCategories
import com.edgespend.app.data.ExpenseEntity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.security.MessageDigest
import java.util.Locale

/**
 * Pure, deterministic, unit-testable parser that extracts debit charges from
 * Indian UPI & banking notifications without any LLM involvement.
 */
object ChargeRegexParser {

    /**
     * Known Indian UPI, payment, and SMS banking package identifiers mapped to human-readable names.
     */
    val SUPPORTED_PACKAGES: Map<String, String> = mapOf(
        "com.google.android.apps.nbu.paisa.user" to "Google Pay",
        "com.phonepe.app" to "PhonePe",
        "net.one97.paytm" to "Paytm",
        "in.org.npci.upiapp" to "BHIM",
        "com.snapwork.hdfc" to "HDFC Bank",
        "com.sbi.lotusintouch" to "SBI YONO",
        "com.csam.icici.bank.imobile" to "ICICI iMobile",
        "com.infrasofttech.centralbank" to "Union Bank",
        "com.axis.mobile" to "Axis Mobile",
        "com.google.android.apps.messaging" to "Bank SMS",
        "com.samsung.android.messaging" to "Bank SMS"
    )

    // Positive debit keywords (case-insensitive word boundary match)
    private val DEBIT_KEYWORD_REGEX = Regex(
        pattern = """\\b(debited|paid|sent|spent|payment\\s+of|transferred|purchase\\s+of)\\b""",
        option = RegexOption.IGNORE_CASE
    )

    // Strict exclusion patterns: credits, refunds, OTPs, balance alerts, promotional offers, failed txns
    private val IGNORE_ALERT_REGEX = Regex(
        pattern = """\\b(credited|received|refund|cashback|otp|one\\s+time\\s+password|verification\\s+code|avail\\s+bal|available\\s+limit|win\\s+up\\s+to|offer|voucher|reward|failed|declined|reversed|mandate\\s+created|autopay\\s+setup|collect\\s+request)\\b""",
        option = RegexOption.IGNORE_CASE
    )

    // Matches Indian currency prefixes: ₹, INR, Rs., Rs, Rupees followed by optional comma-formatted numbers
    private val AMOUNT_REGEX = Regex(
        pattern = """(?:₹|INR|Rs\\.?|Rupees)\\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\\.[0-9]{1,2})?|[0-9]+(?:\\.[0-9]{1,2})?)""",
        option = RegexOption.IGNORE_CASE
    )

    // Ordered merchant extraction patterns covering UPI VPA strings, POS alerts, and GPay/PhonePe formats
    private val MERCHANT_PATTERNS: List<Regex> = listOf(
        // e.g. "Paid ₹240.00 to Swiggy Instamart on Google Pay", "debited ... to BHARATPE9021@yesbank"
        Regex("""\\b(?:paid\\s+to|sent\\s+to|trf\\s+to|transfer\\s+to|to|at|towards)\\s+(?:UPI/(?:P2M|P2A)/[0-9]+/|VPA\\s*:\\s*)?([A-Za-z0-9._@&'-]+(?:\\s+[A-Za-z0-9._@&'-]+){0,4}?)(?=\\s+(?:on|via|using|from|ref|upi|txn|avl|bal|ac|a/c|for|dated|\\.|$)|$)""", RegexOption.IGNORE_CASE),
        // e.g. "Info: UPI/P2M/412398/STARBUCKS COFFEE", "VPA: BLINKIT.GROCERY@axisbank"
        Regex("""(?:Info\\s*:\\s*UPI/(?:P2M|P2A)/[0-9]+/|UPI/(?:P2M|P2A)/[0-9]+/|VPA\\s*:\\s*)([A-Za-z0-9._@&-]+(?:\\s+[A-Za-z0-9._@&-]+){0,3}?)(?=\\s+(?:on|via|using|from|ref|upi|txn|avl|bal|ac|a/c|for|dated|\\.|$)|$)""", RegexOption.IGNORE_CASE)
    )

    data class ParsedCharge(
        val amount: Double,
        val rawMerchant: String,
        val sourceApp: String,
        val timestamp: Long,
        val deduplicationHash: String
    )

    /**
     * Parses a notification payload into a [ParsedCharge], or returns null if the notification
     * is an OTP, credit alert, promotional banner, or lacks a valid INR debit amount.
     */
    fun parseNotification(
        packageName: String,
        title: String?,
        bodyText: String?,
        timestampMillis: Long
    ): ParsedCharge? {
        val combinedText = listOfNotNull(title?.trim(), bodyText?.trim())
            .joinToString(" ")
            .replace(Regex("\\s+"), " ")
            .trim()

        if (combinedText.isBlank()) return null

        // 1. Reject OTPs, credits, promos, cashback, and failed alerts immediately
        if (IGNORE_ALERT_REGEX.containsMatchIn(combinedText)) {
            return null
        }

        // 2. Require an explicit debit keyword
        if (!DEBIT_KEYWORD_REGEX.containsMatchIn(combinedText)) {
            return null
        }

        // 3. Extract INR amount
        val amountMatch = AMOUNT_REGEX.find(combinedText) ?: return null
        val rawAmountStr = amountMatch.groupValues[1].replace(",", "")
        val amount = rawAmountStr.toDoubleOrNull() ?: return null
        if (amount <= 0.0) return null

        // 4. Resolve source app display name
        val sourceApp = resolveSourceApp(packageName, combinedText)

        // 5. Extract raw merchant name or UPI string
        val rawMerchant = extractMerchant(combinedText, title)

        // 6. Compute deterministic deduplication hash: amount + timestamp_minute + sourceApp
        val dedupHash = computeDeduplicationHash(
            amount = amount,
            timestampMillis = timestampMillis,
            sourceApp = sourceApp
        )

        return ParsedCharge(
            amount = amount,
            rawMerchant = rawMerchant,
            sourceApp = sourceApp,
            timestamp = timestampMillis,
            deduplicationHash = dedupHash
        )
    }

    fun resolveSourceApp(packageName: String, combinedText: String): String {
        SUPPORTED_PACKAGES[packageName]?.let { mapped ->
            if (mapped != "Bank SMS") return mapped
        }
        val upper = combinedText.uppercase(Locale.ROOT)
        return when {
            upper.contains("HDFC") -> "HDFC Bank"
            upper.contains("SBI") || upper.contains("STATE BANK") -> "SBI"
            upper.contains("ICICI") -> "ICICI Bank"
            upper.contains("AXIS") -> "Axis Bank"
            upper.contains("UNION BANK") -> "Union Bank"
            upper.contains("GPAY") || upper.contains("GOOGLE PAY") -> "Google Pay"
            upper.contains("PHONEPE") -> "PhonePe"
            upper.contains("PAYTM") -> "Paytm"
            upper.contains("BHIM") -> "BHIM"
            else -> SUPPORTED_PACKAGES[packageName] ?: "UPI / Bank Alert"
        }
    }

    private fun extractMerchant(combinedText: String, title: String?): String {
        for (regex in MERCHANT_PATTERNS) {
            val match = regex.find(combinedText)
            if (match != null) {
                val candidate = match.groupValues[1]
                    .trim()
                    .trimEnd('.', ',', ';', ':', '-')
                if (candidate.length >= 2 && !candidate.equals("account", ignoreCase = true)) {
                    return candidate
                }
            }
        }
        // Fallback to cleaned title or truncated notification snippet
        val fallback = title?.takeIf { it.isNotBlank() } ?: combinedText.take(48)
        return fallback.trim()
    }

    /**
     * Generates a deterministic SHA-256 hash of \`amount + timestamp_minute + sourceApp\`
     * so duplicate alerts within the same minute are never double-counted.
     */
    fun computeDeduplicationHash(
        amount: Double,
        timestampMillis: Long,
        sourceApp: String
    ): String {
        val timestampMinute = timestampMillis / 60_000L
        val normalizedAmount = String.format(Locale.US, "%.2f", amount)
        val normalizedSource = sourceApp.trim().lowercase(Locale.ROOT)
        val rawKey = "\$normalizedAmount|\$timestampMinute|\$normalizedSource"

        val digest = MessageDigest.getInstance("SHA-256")
        val bytes = digest.digest(rawKey.toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }.take(32)
    }
}

/**
 * Android background NotificationListenerService that captures real-time UPI and banking alerts.
 */
class ExpenseNotificationListener : NotificationListenerService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        super.onNotificationPosted(sbn)
        if (sbn == null) return

        val packageName = sbn.packageName ?: return
        // Filter out unrelated system notifications early unless from known UPI/bank or SMS apps
        val isKnownFinancialOrSmsApp = ChargeRegexParser.SUPPORTED_PACKAGES.containsKey(packageName) ||
            packageName.contains("bank", ignoreCase = true) ||
            packageName.contains("upi", ignoreCase = true) ||
            packageName.contains("pay", ignoreCase = true) ||
            packageName.contains("mms", ignoreCase = true) ||
            packageName.contains("messaging", ignoreCase = true)

        if (!isKnownFinancialOrSmsApp) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
        val regularText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()
        val bodyText = bigText ?: regularText

        val parsed = ChargeRegexParser.parseNotification(
            packageName = packageName,
            title = title,
            bodyText = bodyText,
            timestampMillis = sbn.postTime
        ) ?: return

        val entity = ExpenseEntity(
            amount = parsed.amount,
            rawMerchant = parsed.rawMerchant,
            cleanMerchantName = null,
            category = ExpenseCategories.UNCATEGORIZED,
            sourceApp = parsed.sourceApp,
            timestamp = parsed.timestamp,
            isCategorized = false,
            deduplicationHash = parsed.deduplicationHash
        )

        serviceScope.launch {
            val dao = AppDatabase.getInstance(applicationContext).expenseDao()
            dao.insertExpense(entity)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        serviceScope.cancel()
    }
}`
  },
  {
    id: 'mcp_protocol_handler',
    filename: 'McpProtocolHandler.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/mcp/McpProtocolHandler.kt',
    layer: '5. Embedded Ktor CIO MCP Server',
    description: 'Full JSON-RPC 2.0 Model Context Protocol handler exposing initialize, tools/list, and tools/call for the 4 EdgeSpend tools.',
    language: 'kotlin',
    code: `package com.edgespend.app.mcp

import com.edgespend.app.data.ExpenseCategories
import com.edgespend.app.data.ExpenseDao
import com.edgespend.app.data.ExpenseEntity
import com.edgespend.app.service.ChargeRegexParser
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.TemporalAdjusters
import java.time.DayOfWeek

@Serializable
data class JsonRpcRequest(
    val jsonrpc: String = "2.0",
    val id: JsonElement? = null,
    val method: String,
    val params: JsonObject? = null
)

@Serializable
data class JsonRpcResponse(
    val jsonrpc: String = "2.0",
    val id: JsonElement? = JsonNull,
    val result: JsonElement? = null,
    val error: JsonRpcError? = null
)

@Serializable
data class JsonRpcError(
    val code: Int,
    val message: String,
    val data: JsonElement? = null
)

/**
 * Handles JSON-RPC 2.0 Model Context Protocol (MCP) messages from Google AI Edge Gallery
 * on http://127.0.0.1:8765/mcp.
 */
class McpProtocolHandler(
    private val expenseDao: ExpenseDao,
    private val zoneId: ZoneId = ZoneId.systemDefault()
) {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        prettyPrint = false
    }

    private val isoFormatter = DateTimeFormatter.ISO_OFFSET_DATE_TIME.withZone(zoneId)

    suspend fun handleRawJsonRpc(requestBody: String): String {
        val request = try {
            json.decodeFromString<JsonRpcRequest>(requestBody)
        } catch (e: Exception) {
            val errResponse = JsonRpcResponse(
                id = JsonNull,
                error = JsonRpcError(-32700, "Parse error: \${e.message}")
            )
            return json.encodeToString(errResponse)
        }

        val response = dispatch(request)
        return json.encodeToString(response)
    }

    suspend fun dispatch(request: JsonRpcRequest): JsonRpcResponse {
        return try {
            when (request.method) {
                "initialize" -> handleInitialize(request)
                "notifications/initialized", "ping" -> JsonRpcResponse(
                    id = request.id,
                    result = buildJsonObject {}
                )
                "tools/list" -> handleToolsList(request)
                "tools/call" -> handleToolsCall(request)
                else -> JsonRpcResponse(
                    id = request.id,
                    error = JsonRpcError(-32601, "Method not found: \${request.method}")
                )
            }
        } catch (e: Exception) {
            JsonRpcResponse(
                id = request.id,
                error = JsonRpcError(-32603, "Internal MCP error: \${e.message}")
            )
        }
    }

    private fun handleInitialize(request: JsonRpcRequest): JsonRpcResponse {
        val result = buildJsonObject {
            put("protocolVersion", "2024-11-05")
            putJsonObject("capabilities") {
                putJsonObject("tools") {
                    put("listChanged", false)
                }
            }
            putJsonObject("serverInfo") {
                put("name", "edgespend-local-mcp")
                put("version", "1.0.0")
            }
        }
        return JsonRpcResponse(id = request.id, result = result)
    }

    private fun handleToolsList(request: JsonRpcRequest): JsonRpcResponse {
        val categoryEnumArray = buildJsonArray {
            ExpenseCategories.VALID_CATEGORIES.forEach { add(JsonPrimitive(it)) }
        }

        val toolsArray = buildJsonArray {
            // Tool 1: get_expense_summary
            add(buildJsonObject {
                put("name", "get_expense_summary")
                put(
                    "description",
                    "Returns exact SQLite-calculated spending totals grouped by category and transaction count for the specified timeframe. Never use LLM arithmetic; use these exact SQL figures."
                )
                putJsonObject("inputSchema") {
                    put("type", "object")
                    putJsonObject("properties") {
                        putJsonObject("timeframe") {
                            put("type", "string")
                            putJsonArray("enum") {
                                add(JsonPrimitive("today"))
                                add(JsonPrimitive("this_week"))
                                add(JsonPrimitive("this_month"))
                                add(JsonPrimitive("all_time"))
                            }
                            put("description", "Time window for SQL aggregation.")
                        }
                    }
                    putJsonArray("required") {
                        add(JsonPrimitive("timeframe"))
                    }
                }
            })

            // Tool 2: get_uncategorized_charges
            add(buildJsonObject {
                put("name", "get_uncategorized_charges")
                put(
                    "description",
                    "Returns up to 20 transactions where isCategorized = false (id, amount, rawMerchant, sourceApp, date) so the on-device LLM in Edge Gallery can classify messy UPI strings."
                )
                putJsonObject("inputSchema") {
                    put("type", "object")
                    putJsonObject("properties") {}
                }
            })

            // Tool 3: batch_update_categories
            add(buildJsonObject {
                put("name", "batch_update_categories")
                put(
                    "description",
                    "Updates cleanMerchantName and category in Room SQLite for a batch of classified transactions."
                )
                putJsonObject("inputSchema") {
                    put("type", "object")
                    putJsonObject("properties") {
                        putJsonObject("updates") {
                            put("type", "array")
                            putJsonObject("items") {
                                put("type", "object")
                                putJsonObject("properties") {
                                    putJsonObject("id") { put("type", "integer") }
                                    putJsonObject("cleanMerchantName") { put("type", "string") }
                                    putJsonObject("category") {
                                        put("type", "string")
                                        put("enum", categoryEnumArray)
                                    }
                                }
                                putJsonArray("required") {
                                    add(JsonPrimitive("id"))
                                    add(JsonPrimitive("cleanMerchantName"))
                                    add(JsonPrimitive("category"))
                                }
                            }
                        }
                    }
                    putJsonArray("required") {
                        add(JsonPrimitive("updates"))
                    }
                }
            })

            // Tool 4: add_manual_expense
            add(buildJsonObject {
                put("name", "add_manual_expense")
                put(
                    "description",
                    "Adds a manual or cash expense directly into the local Room SQLite database from an Edge Gallery chat prompt."
                )
                putJsonObject("inputSchema") {
                    put("type", "object")
                    putJsonObject("properties") {
                        putJsonObject("amount") {
                            put("type", "number")
                            put("description", "Amount in INR (₹)")
                        }
                        putJsonObject("merchantName") {
                            put("type", "string")
                            put("description", "Merchant or description of the cash expense")
                        }
                        putJsonObject("category") {
                            put("type", "string")
                            put("enum", categoryEnumArray)
                        }
                        putJsonObject("sourceApp") {
                            put("type", "string")
                            put("description", "Optional payment method, defaults to 'Cash / Manual'")
                        }
                    }
                    putJsonArray("required") {
                        add(JsonPrimitive("amount"))
                        add(JsonPrimitive("merchantName"))
                    }
                }
            })
        }

        val result = buildJsonObject {
            put("tools", toolsArray)
        }
        return JsonRpcResponse(id = request.id, result = result)
    }

    private suspend fun handleToolsCall(request: JsonRpcRequest): JsonRpcResponse {
        val params = request.params ?: return JsonRpcResponse(
            id = request.id,
            error = JsonRpcError(-32602, "Missing params in tools/call")
        )

        val toolName = params["name"]?.jsonPrimitive?.contentOrNull ?: return JsonRpcResponse(
            id = request.id,
            error = JsonRpcError(-32602, "Missing tool name")
        )
        val args = params["arguments"]?.jsonObject ?: buildJsonObject {}

        val payloadJson: JsonObject = when (toolName) {
            "get_expense_summary" -> executeGetExpenseSummary(args)
            "get_uncategorized_charges" -> executeGetUncategorizedCharges()
            "batch_update_categories" -> executeBatchUpdateCategories(args)
            "add_manual_expense" -> executeAddManualExpense(args)
            else -> return JsonRpcResponse(
                id = request.id,
                error = JsonRpcError(-32602, "Unknown tool: \$toolName")
            )
        }

        val mcpResult = buildJsonObject {
            putJsonArray("content") {
                add(buildJsonObject {
                    put("type", "text")
                    put("text", json.encodeToString(payloadJson))
                })
            }
            put("structuredContent", payloadJson)
            put("isError", false)
        }

        return JsonRpcResponse(id = request.id, result = mcpResult)
    }

    private suspend fun executeGetExpenseSummary(args: JsonObject): JsonObject {
        val timeframe = args["timeframe"]?.jsonPrimitive?.contentOrNull ?: "this_month"
        val (startMillis, endMillis) = resolveTimeframeWindow(timeframe)

        val totalSpend = expenseDao.getTotalSpentBetween(startMillis, endMillis)
        val totalCount = expenseDao.getTransactionCountBetween(startMillis, endMillis)
        val byCategory = expenseDao.getCategoryTotalsBetween(startMillis, endMillis)

        return buildJsonObject {
            put("timeframe", timeframe)
            put("currency", "INR")
            put("totalSpend", totalSpend)
            put("formattedTotalSpend", "₹\${String.format("%,.2f", totalSpend)}")
            put("totalTransactionCount", totalCount)
            putJsonArray("categoryBreakdown") {
                byCategory.forEach { row ->
                    add(buildJsonObject {
                        put("category", row.category)
                        put("totalAmount", row.totalAmount)
                        put("formattedAmount", "₹\${String.format("%,.2f", row.totalAmount)}")
                        put("transactionCount", row.transactionCount)
                    })
                }
            }
        }
    }

    private suspend fun executeGetUncategorizedCharges(): JsonObject {
        val rows = expenseDao.getUncategorizedCharges(limit = 20)
        return buildJsonObject {
            put("count", rows.size)
            putJsonArray("uncategorizedCharges") {
                rows.forEach { entity ->
                    add(buildJsonObject {
                        put("id", entity.id)
                        put("amount", entity.amount)
                        put("rawMerchant", entity.rawMerchant)
                        put("sourceApp", entity.sourceApp)
                        put("date", isoFormatter.format(Instant.ofEpochMilli(entity.timestamp)))
                    })
                }
            }
        }
    }

    private suspend fun executeBatchUpdateCategories(args: JsonObject): JsonObject {
        val updatesArray: JsonArray = args["updates"]?.jsonArray ?: buildJsonArray {}
        val parsedTriples = mutableListOf<Triple<Long, String, String>>()

        for (element in updatesArray) {
            val obj = element.jsonObject
            val id = obj["id"]?.jsonPrimitive?.longOrNull ?: continue
            val cleanMerchantName = obj["cleanMerchantName"]?.jsonPrimitive?.contentOrNull ?: continue
            val category = obj["category"]?.jsonPrimitive?.contentOrNull ?: ExpenseCategories.OTHER
            parsedTriples.add(Triple(id, cleanMerchantName, category))
        }

        val updatedCount = expenseDao.batchUpdateCategories(parsedTriples)
        return buildJsonObject {
            put("status", "success")
            put("requestedCount", parsedTriples.size)
            put("updatedCount", updatedCount)
        }
    }

    private suspend fun executeAddManualExpense(args: JsonObject): JsonObject {
        val amount = args["amount"]?.jsonPrimitive?.doubleOrNull ?: 0.0
        val merchantName = args["merchantName"]?.jsonPrimitive?.contentOrNull?.trim() ?: "Cash Expense"
        val rawCategory = args["category"]?.jsonPrimitive?.contentOrNull
        val sourceApp = args["sourceApp"]?.jsonPrimitive?.contentOrNull?.trim() ?: "Cash / Manual"

        require(amount > 0.0) { "Amount must be greater than 0" }

        val isCategorized = !rawCategory.isNullOrBlank() &&
            !rawCategory.equals(ExpenseCategories.UNCATEGORIZED, ignoreCase = true)
        val normalizedCategory = if (isCategorized) {
            ExpenseCategories.normalizeOrDefault(rawCategory!!)
        } else {
            ExpenseCategories.UNCATEGORIZED
        }

        val now = System.currentTimeMillis()
        val dedupHash = ChargeRegexParser.computeDeduplicationHash(
            amount = amount,
            timestampMillis = now,
            sourceApp = "\$sourceApp|\$merchantName"
        )

        val entity = ExpenseEntity(
            amount = amount,
            rawMerchant = merchantName,
            cleanMerchantName = if (isCategorized) merchantName else null,
            category = normalizedCategory,
            sourceApp = sourceApp,
            timestamp = now,
            isCategorized = isCategorized,
            deduplicationHash = dedupHash
        )

        val insertedId = expenseDao.insertExpense(entity)
        return buildJsonObject {
            put("status", if (insertedId != -1L) "inserted" else "duplicate_ignored")
            put("id", insertedId)
            put("amount", amount)
            put("merchantName", merchantName)
            put("category", normalizedCategory)
            put("isCategorized", isCategorized)
        }
    }

    fun resolveTimeframeWindow(timeframe: String): Pair<Long, Long> {
        val nowMillis = System.currentTimeMillis()
        val today = LocalDate.now(zoneId)
        val startMillis = when (timeframe.lowercase()) {
            "today" -> today.atStartOfDay(zoneId).toInstant().toEpochMilli()
            "this_week" -> today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .atStartOfDay(zoneId).toInstant().toEpochMilli()
            "this_month" -> today.withDayOfMonth(1)
                .atStartOfDay(zoneId).toInstant().toEpochMilli()
            "all_time" -> 0L
            else -> today.withDayOfMonth(1).atStartOfDay(zoneId).toInstant().toEpochMilli()
        }
        return startMillis to nowMillis
    }
}`
  },
  {
    id: 'mcp_server_service',
    filename: 'McpServerService.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/mcp/McpServerService.kt',
    layer: '5. Embedded Ktor CIO MCP Server',
    description: 'Android ForegroundService running Ktor CIO strictly bound to host = "127.0.0.1" and port = 8765 exposing POST /mcp.',
    language: 'kotlin',
    code: `package com.edgespend.app.mcp

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.edgespend.app.data.AppDatabase
import com.edgespend.app.ui.MainActivity
import io.ktor.http.ContentType
import io.ktor.http.HttpStatusCode
import io.ktor.server.application.call
import io.ktor.server.cio.CIO
import io.ktor.server.cio.CIOApplicationEngine
import io.ktor.server.engine.ApplicationEngine
import io.ktor.server.engine.embeddedServer
import io.ktor.server.request.receiveText
import io.ktor.server.response.respondText
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.routing
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/**
 * Foreground Service hosting the embedded Ktor CIO server bound strictly to 127.0.0.1:8765.
 * Exposes the JSON-RPC 2.0 MCP endpoint at http://127.0.0.1:8765/mcp for Google AI Edge Gallery.
 */
class McpServerService : Service() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var ktorServer: ApplicationEngine? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP_SERVER -> {
                stopMcpServer()
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
            else -> {
                startForeground(NOTIFICATION_ID, buildForegroundNotification())
                startMcpServerIfNeeded()
                return START_STICKY
            }
        }
    }

    private fun startMcpServerIfNeeded() {
        if (ktorServer != null) return

        val dao = AppDatabase.getInstance(applicationContext).expenseDao()
        val protocolHandler = McpProtocolHandler(dao)

        serviceScope.launch {
            try {
                val engine = embeddedServer(
                    factory = CIO,
                    host = LOOPBACK_HOST,
                    port = MCP_PORT
                ) {
                    routing {
                        // Health check & metadata endpoint on GET /mcp
                        get("/mcp") {
                            call.respondText(
                                text = """{"server":"EdgeSpend Local MCP","status":"active","endpoint":"http://127.0.0.1:8765/mcp","zeroCloud":true}""",
                                contentType = ContentType.Application.Json,
                                status = HttpStatusCode.OK
                            )
                        }

                        // Primary JSON-RPC 2.0 MCP endpoint for Google AI Edge Gallery
                        post("/mcp") {
                            val requestBody = call.receiveText()
                            val responseJson = protocolHandler.handleRawJsonRpc(requestBody)
                            call.respondText(
                                text = responseJson,
                                contentType = ContentType.Application.Json,
                                status = HttpStatusCode.OK
                            )
                        }
                    }
                }
                engine.start(wait = false)
                ktorServer = engine
                _isServerRunning.value = true
            } catch (e: Exception) {
                _isServerRunning.value = false
            }
        }
    }

    private fun stopMcpServer() {
        ktorServer?.stop(gracePeriodMillis = 500, timeoutMillis = 1500)
        ktorServer = null
        _isServerRunning.value = false
    }

    private fun buildForegroundNotification(): Notification {
        val openAppIntent = Intent(this, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            openAppIntent,
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
            .setContentTitle("EdgeSpend Local MCP Active")
            .setContentText("Listening strictly on http://127.0.0.1:8765/mcp (100% Offline)")
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "EdgeSpend Local MCP Server",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps the localhost 127.0.0.1:8765 MCP server active for Google AI Edge Gallery sync."
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        stopMcpServer()
        serviceScope.cancel()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val LOOPBACK_HOST = "127.0.0.1"
        const val MCP_PORT = 8765
        const val MCP_URL = "http://127.0.0.1:8765/mcp"

        private const val CHANNEL_ID = "edgespend_mcp_channel"
        private const val NOTIFICATION_ID = 8765
        const val ACTION_START_SERVER = "com.edgespend.app.action.START_MCP"
        const val ACTION_STOP_SERVER = "com.edgespend.app.action.STOP_MCP"

        private val _isServerRunning = MutableStateFlow(false)
        val isServerRunning: StateFlow<Boolean> = _isServerRunning.asStateFlow()

        fun start(context: Context) {
            val intent = Intent(context, McpServerService::class.java).apply {
                action = ACTION_START_SERVER
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            val intent = Intent(context, McpServerService::class.java).apply {
                action = ACTION_STOP_SERVER
            }
            context.startService(intent)
        }
    }
}`
  },
  {
    id: 'expense_viewmodel',
    filename: 'ExpenseViewModel.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/ui/ExpenseViewModel.kt',
    layer: '6. Jetpack Compose UI & ViewModel',
    description: 'Reactive ViewModel combining SQL totals for Today & This Month, category breakdown projections, MCP server state, and manual expense actions.',
    language: 'kotlin',
    code: `package com.edgespend.app.ui

import android.app.Application
import android.content.ComponentName
import android.content.Context
import android.provider.Settings
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.edgespend.app.data.AppDatabase
import com.edgespend.app.data.CategoryTotalProjection
import com.edgespend.app.data.ExpenseCategories
import com.edgespend.app.data.ExpenseEntity
import com.edgespend.app.mcp.McpServerService
import com.edgespend.app.service.ChargeRegexParser
import com.edgespend.app.service.ExpenseNotificationListener
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.ZoneId

data class DashboardUiState(
    val todaySpend: Double = 0.0,
    val monthSpend: Double = 0.0,
    val categoryBreakdown: List<CategoryTotalProjection> = emptyList(),
    val recentTransactions: List<ExpenseEntity> = emptyList(),
    val uncategorizedCount: Int = 0,
    val isMcpServerRunning: Boolean = false,
    val isNotificationListenerEnabled: Boolean = false
)

class ExpenseViewModel(application: Application) : AndroidViewModel(application) {

    private val dao = AppDatabase.getInstance(application).expenseDao()
    private val zoneId = ZoneId.systemDefault()

    private val _isNotificationListenerEnabled = MutableStateFlow(
        checkNotificationListenerPermission(application)
    )

    private val todayStartMillis: Long
        get() = LocalDate.now(zoneId).atStartOfDay(zoneId).toInstant().toEpochMilli()

    private val monthStartMillis: Long
        get() = LocalDate.now(zoneId).withDayOfMonth(1).atStartOfDay(zoneId).toInstant().toEpochMilli()

    private val farFutureMillis: Long = Long.MAX_VALUE

    val uiState: StateFlow<DashboardUiState> = combine(
        dao.observeTotalSpentBetween(todayStartMillis, farFutureMillis),
        dao.observeTotalSpentBetween(monthStartMillis, farFutureMillis),
        dao.observeCategoryTotalsBetween(monthStartMillis, farFutureMillis),
        dao.observeAllExpenses(),
        McpServerService.isServerRunning
    ) { todayTotal, monthTotal, categories, allExpenses, mcpActive ->
        DashboardUiState(
            todaySpend = todayTotal,
            monthSpend = monthTotal,
            categoryBreakdown = categories,
            recentTransactions = allExpenses,
            uncategorizedCount = allExpenses.count { !it.isCategorized },
            isMcpServerRunning = mcpActive,
            isNotificationListenerEnabled = _isNotificationListenerEnabled.value
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = DashboardUiState()
    )

    fun refreshPermissionStatus() {
        _isNotificationListenerEnabled.value =
            checkNotificationListenerPermission(getApplication())
    }

    fun toggleMcpServer(enable: Boolean) {
        val context = getApplication<Application>()
        if (enable) {
            McpServerService.start(context)
        } else {
            McpServerService.stop(context)
        }
    }

    fun updateTransactionCategory(
        expenseId: Long,
        cleanMerchantName: String,
        newCategory: String
    ) {
        viewModelScope.launch {
            val normalized = ExpenseCategories.normalizeOrDefault(newCategory)
            dao.updateCategoryAndMerchant(
                id = expenseId,
                cleanMerchantName = cleanMerchantName.trim(),
                category = normalized
            )
        }
    }

    fun addManualCashExpense(
        amount: Double,
        merchantName: String,
        category: String
    ) {
        if (amount <= 0.0 || merchantName.isBlank()) return
        viewModelScope.launch {
            val now = System.currentTimeMillis()
            val isCategorized = !category.equals(ExpenseCategories.UNCATEGORIZED, ignoreCase = true)
            val normalizedCategory = if (isCategorized) {
                ExpenseCategories.normalizeOrDefault(category)
            } else {
                ExpenseCategories.UNCATEGORIZED
            }

            val dedupHash = ChargeRegexParser.computeDeduplicationHash(
                amount = amount,
                timestampMillis = now,
                sourceApp = "Cash|\$merchantName"
            )

            dao.insertExpense(
                ExpenseEntity(
                    amount = amount,
                    rawMerchant = merchantName.trim(),
                    cleanMerchantName = if (isCategorized) merchantName.trim() else null,
                    category = normalizedCategory,
                    sourceApp = "Cash / Manual",
                    timestamp = now,
                    isCategorized = isCategorized,
                    deduplicationHash = dedupHash
                )
            )
        }
    }

    companion object {
        const val EDGE_GALLERY_PROMPT =
            "Check my uncategorized charges using the EdgeSpend MCP tool, classify each merchant into the standard categories, save the updates back to EdgeSpend, and give me a clear summary of my spending so far this month."

        fun checkNotificationListenerPermission(context: Context): Boolean {
            val cn = ComponentName(context, ExpenseNotificationListener::class.java)
            val flat = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            )
            return flat?.split(":")?.any { ComponentName.unflattenFromString(it) == cn } == true
        }
    }
}`
  },
  {
    id: 'dashboard_screen',
    filename: 'DashboardScreen.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/ui/DashboardScreen.kt',
    layer: '6. Jetpack Compose UI & ViewModel',
    description: 'Material 3 Jetpack Compose UI featuring Monthly/Today SQL Spend Cards, MCP Server Loopback Sync Card, Category Breakdown, Tap-to-Edit Dialog, Add Cash Expense Dialog, and Edge Gallery Prompt Helper Sheet.',
    language: 'kotlin',
    code: `package com.edgespend.app.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.SmartToy
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.edgespend.app.data.CategoryTotalProjection
import com.edgespend.app.data.ExpenseCategories
import com.edgespend.app.data.ExpenseEntity
import com.edgespend.app.mcp.McpServerService
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DashboardScreen(
    uiState: DashboardUiState,
    onToggleMcpServer: (Boolean) -> Unit,
    onAddManualExpense: (Double, String, String) -> Unit,
    onUpdateCategory: (Long, String, String) -> Unit
) {
    val context = LocalContext.current
    var showAddExpenseDialog by remember { mutableStateOf(false) }
    var showPromptHelperSheet by remember { mutableStateOf(false) }
    var editingExpense by remember { mutableStateOf<ExpenseEntity?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "EdgeSpend",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "100% Offline SQLite • Local MCP 127.0.0.1:8765",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                actions = {
                    OutlinedButton(
                        onClick = { showPromptHelperSheet = true },
                        modifier = Modifier.padding(end = 12.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.SmartToy,
                            contentDescription = "Edge Gallery Prompt Helper",
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("AI Prompt")
                    }
                }
            )
        },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { showAddExpenseDialog = true },
                icon = { Icon(Icons.Default.Add, contentDescription = null) },
                text = { Text("+ Add Cash Expense") }
            )
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // 1. Top Card: Exact SQL Figures for This Month & Today
            item {
                SpendSummaryCard(
                    monthSpend = uiState.monthSpend,
                    todaySpend = uiState.todaySpend,
                    uncategorizedCount = uiState.uncategorizedCount
                )
            }

            // 2. Sync Status Card: NotificationListener Permission & 127.0.0.1:8765 MCP Server
            item {
                McpSyncStatusCard(
                    isNotificationGranted = uiState.isNotificationListenerEnabled,
                    isMcpActive = uiState.isMcpServerRunning,
                    onToggleMcp = onToggleMcpServer,
                    onOpenNotificationSettings = {
                        context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                    },
                    onCopyMcpUrl = {
                        copyToClipboard(context, "EdgeSpend MCP URL", McpServerService.MCP_URL)
                    },
                    onOpenPromptSheet = { showPromptHelperSheet = true }
                )
            }

            // 3. Exact SQL Category Breakdown (GROUP BY category)
            if (uiState.categoryBreakdown.isNotEmpty()) {
                item {
                    CategoryBreakdownCard(
                        categories = uiState.categoryBreakdown,
                        monthTotal = uiState.monthSpend
                    )
                }
            }

            // 4. Recent Transactions Header
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Recent Transactions (\${uiState.recentTransactions.size})",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "Tap row to edit category",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            // 5. Recent Transactions List
            if (uiState.recentTransactions.isEmpty()) {
                item {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f)
                        )
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = "No UPI or bank charges captured yet",
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.SemiBold
                            )
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(
                                text = "Incoming debit notifications from Google Pay, PhonePe, Paytm, BHIM, and Indian banks will appear here automatically.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            } else {
                items(
                    items = uiState.recentTransactions,
                    key = { it.id }
                ) { expense ->
                    TransactionRowCard(
                        expense = expense,
                        onClick = { editingExpense = expense }
                    )
                }
            }

            item { Spacer(modifier = Modifier.height(72.dp)) }
        }
    }

    if (showAddExpenseDialog) {
        AddManualExpenseDialog(
            onDismiss = { showAddExpenseDialog = false },
            onConfirm = { amount, merchant, category ->
                onAddManualExpense(amount, merchant, category)
                showAddExpenseDialog = false
            }
        )
    }

    editingExpense?.let { target ->
        EditCategoryDialog(
            expense = target,
            onDismiss = { editingExpense = null },
            onSave = { cleanMerchant, selectedCategory ->
                onUpdateCategory(target.id, cleanMerchant, selectedCategory)
                editingExpense = null
            }
        )
    }

    if (showPromptHelperSheet) {
        PromptHelperBottomSheet(
            onDismiss = { showPromptHelperSheet = false },
            onCopyPrompt = {
                copyToClipboard(
                    context = context,
                    label = "Edge Gallery Prompt",
                    text = ExpenseViewModel.EDGE_GALLERY_PROMPT
                )
            },
            onCopyUrl = {
                copyToClipboard(
                    context = context,
                    label = "EdgeSpend MCP URL",
                    text = McpServerService.MCP_URL
                )
            }
        )
    }
}

@Composable
private fun SpendSummaryCard(
    monthSpend: Double,
    todaySpend: Double,
    uncategorizedCount: Int
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.primaryContainer
        )
    ) {
        Column(modifier = Modifier.padding(20.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "TOTAL SPENT THIS MONTH",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.8f)
                )
                Surface(
                    shape = RoundedCornerShape(50),
                    color = MaterialTheme.colorScheme.primary.copy(alpha = 0.15f)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Default.Security,
                            contentDescription = null,
                            modifier = Modifier.size(14.dp),
                            tint = MaterialTheme.colorScheme.primary
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Exact SQL Math",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = formatInr(monthSpend),
                style = MaterialTheme.typography.displaySmall,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = MaterialTheme.colorScheme.onPrimaryContainer
            )

            Spacer(modifier = Modifier.height(16.dp))
            HorizontalDivider(
                color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.15f)
            )
            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(
                        text = "Spent Today",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.75f)
                    )
                    Text(
                        text = formatInr(todaySpend),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }

                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = "Uncategorized Queue",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.75f)
                    )
                    Text(
                        text = "\$uncategorizedCount pending AI sync",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.SemiBold,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
            }
        }
    }
}

@Composable
private fun McpSyncStatusCard(
    isNotificationGranted: Boolean,
    isMcpActive: Boolean,
    onToggleMcp: (Boolean) -> Unit,
    onOpenNotificationSettings: () -> Unit,
    onCopyMcpUrl: () -> Unit,
    onOpenPromptSheet: () -> Unit
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text(
                text = "Google AI Edge Gallery & Local MCP Sync",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold
            )

            // Row 1: NotificationListener Permission
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = if (isNotificationGranted) Icons.Default.CheckCircle else Icons.Default.Warning,
                        contentDescription = null,
                        tint = if (isNotificationGranted) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(
                            text = "UPI & Bank Notification Listener",
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = if (isNotificationGranted) "Granted • Auto-capturing INR debit alerts" else "Permission required to capture UPI alerts",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                if (!isNotificationGranted) {
                    TextButton(onClick = onOpenNotificationSettings) {
                        Text("Grant")
                    }
                }
            }

            HorizontalDivider()

            // Row 2: Ktor CIO MCP Server on 127.0.0.1:8765
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Ktor CIO Loopback MCP Server",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium
                    )
                    Text(
                        text = if (isMcpActive) "Active on 127.0.0.1:8765/mcp" else "Stopped • Toggle on to sync with Edge Gallery",
                        style = MaterialTheme.typography.bodySmall,
                        fontFamily = FontFamily.Monospace,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Switch(
                    checked = isMcpActive,
                    onCheckedChange = onToggleMcp
                )
            }

            // One-tap Copy MCP URL + Quick Instructions
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(12.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = McpServerService.MCP_URL,
                            style = MaterialTheme.typography.bodyMedium,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.SemiBold
                        )
                        Button(onClick = onCopyMcpUrl) {
                            Icon(
                                imageVector = Icons.Default.ContentCopy,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Copy MCP URL")
                        }
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Paste http://127.0.0.1:8765/mcp into Google AI Edge Gallery → MCP Tools → Add Local Server, then tap 'AI Prompt' above to classify messy UPI strings.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun CategoryBreakdownCard(
    categories: List<CategoryTotalProjection>,
    monthTotal: Double
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = "Monthly Category Breakdown (SQL GROUP BY)",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold
            )

            categories.forEach { item ->
                val fraction = if (monthTotal > 0.0) {
                    (item.totalAmount / monthTotal).toFloat().coerceIn(0f, 1f)
                } else 0f

                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "\${item.category} (\${item.transactionCount})",
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.Medium
                        )
                        Text(
                            text = formatInr(item.totalAmount),
                            style = MaterialTheme.typography.bodyMedium,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    LinearProgressIndicator(
                        progress = { fraction },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(3.dp))
                    )
                }
            }
        }
    }
}

@Composable
private fun TransactionRowCard(
    expense: ExpenseEntity,
    onClick: () -> Unit
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(14.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = expense.displayMerchant,
                    style = MaterialTheme.typography.bodyLarge,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (expense.cleanMerchantName != null && expense.cleanMerchantName != expense.rawMerchant) {
                    Text(
                        text = "Raw UPI: \${expense.rawMerchant}",
                        style = MaterialTheme.typography.labelSmall,
                        fontFamily = FontFamily.Monospace,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "\${expense.category} · \${expense.sourceApp} · \${formatTimestamp(expense.timestamp)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (expense.isCategorized) {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    } else {
                        MaterialTheme.colorScheme.error
                    }
                )
            }

            Spacer(modifier = Modifier.width(12.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = formatInr(expense.amount),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace
                )
                Spacer(modifier = Modifier.width(6.dp))
                Icon(
                    imageVector = Icons.Default.Edit,
                    contentDescription = "Edit Category",
                    modifier = Modifier.size(16.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun EditCategoryDialog(
    expense: ExpenseEntity,
    onDismiss: () -> Unit,
    onSave: (String, String) -> Unit
) {
    var cleanMerchant by remember { mutableStateOf(expense.displayMerchant) }
    var selectedCategory by remember {
        mutableStateOf(
            if (expense.category in ExpenseCategories.VALID_CATEGORIES) expense.category
            else ExpenseCategories.FOOD_AND_DINING
        )
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Categorize Transaction") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = "Raw String: \${expense.rawMerchant}",
                    style = MaterialTheme.typography.labelSmall,
                    fontFamily = FontFamily.Monospace,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                OutlinedTextField(
                    value = cleanMerchant,
                    onValueChange = { cleanMerchant = it },
                    label = { Text("Clean Merchant Name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Text(
                    text = "Category",
                    style = MaterialTheme.typography.labelMedium
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    ExpenseCategories.VALID_CATEGORIES.forEach { category ->
                        FilterChip(
                            selected = selectedCategory == category,
                            onClick = { selectedCategory = category },
                            label = { Text(category) }
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onSave(cleanMerchant, selectedCategory) },
                enabled = cleanMerchant.isNotBlank()
            ) {
                Text("Save to SQLite")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AddManualExpenseDialog(
    onDismiss: () -> Unit,
    onConfirm: (Double, String, String) -> Unit
) {
    var amountInput by remember { mutableStateOf("") }
    var merchantInput by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf(ExpenseCategories.FOOD_AND_DINING) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add Cash / Manual Expense") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = amountInput,
                    onValueChange = { amountInput = it },
                    label = { Text("Amount (₹ INR)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = merchantInput,
                    onValueChange = { merchantInput = it },
                    label = { Text("Merchant / Description") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    ExpenseCategories.ALL_DISPLAY_CATEGORIES.forEach { category ->
                        FilterChip(
                            selected = selectedCategory == category,
                            onClick = { selectedCategory = category },
                            label = { Text(category) }
                        )
                    }
                }
            }
        },
        confirmButton = {
            val parsedAmount = amountInput.toDoubleOrNull() ?: 0.0
            Button(
                onClick = { onConfirm(parsedAmount, merchantInput, selectedCategory) },
                enabled = parsedAmount > 0.0 && merchantInput.isNotBlank()
            ) {
                Text("Add Expense")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PromptHelperBottomSheet(
    onDismiss: () -> Unit,
    onCopyPrompt: () -> Unit,
    onCopyUrl: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Text(
                text = "Google AI Edge Gallery Prompt Helper",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold
            )
            Text(
                text = "1. Connect Edge Gallery to your local loopback MCP endpoint:",
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = McpServerService.MCP_URL,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.SemiBold
                )
                OutlinedButton(onClick = onCopyUrl) {
                    Text("Copy URL")
                }
            }

            Text(
                text = "2. Copy and paste this prompt into Google AI Edge Gallery chat:",
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium
            )

            Surface(
                shape = RoundedCornerShape(12.dp),
                color = MaterialTheme.colorScheme.secondaryContainer,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "\\"Check my uncategorized charges using the EdgeSpend MCP tool, classify each merchant into the standard categories, save the updates back to EdgeSpend, and give me a clear summary of my spending so far this month.\\"",
                    modifier = Modifier.padding(14.dp),
                    style = MaterialTheme.typography.bodyMedium
                )
            }

            Button(
                onClick = onCopyPrompt,
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.ContentCopy, contentDescription = null)
                Spacer(modifier = Modifier.width(8.dp))
                Text("Copy Prompt for Edge Gallery")
            }

            Spacer(modifier = Modifier.height(20.dp))
        }
    }
}

private fun formatInr(amount: Double): String {
    val formatter = NumberFormat.getCurrencyInstance(Locale("en", "IN"))
    return formatter.format(amount)
}

private fun formatTimestamp(timestampMillis: Long): String {
    val sdf = SimpleDateFormat("dd MMM, hh:mm a", Locale.getDefault())
    return sdf.format(Date(timestampMillis))
}

private fun copyToClipboard(context: Context, label: String, text: String) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText(label, text))
    Toast.makeText(context, "\$label copied to clipboard", Toast.LENGTH_SHORT).show()
}`
  },
  {
    id: 'main_activity',
    filename: 'MainActivity.kt',
    relativePath: 'app/src/main/java/com/edgespend/app/ui/MainActivity.kt',
    layer: '6. Jetpack Compose UI & ViewModel',
    description: 'Entry-point ComponentActivity that boots the local 127.0.0.1:8765 Ktor MCP foreground service and mounts DashboardScreen.',
    language: 'kotlin',
    code: `package com.edgespend.app.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.Color
import com.edgespend.app.mcp.McpServerService

private val EdgeSpendColorScheme = lightColorScheme(
    primary = Color(0xFF047857),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFD1FAE5),
    onPrimaryContainer = Color(0xFF064E3B),
    secondary = Color(0xFF0F172A),
    secondaryContainer = Color(0xFFF1F5F9),
    background = Color(0xFFF8FAFC),
    surface = Color.White
)

class MainActivity : ComponentActivity() {

    private val viewModel: ExpenseViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        // Automatically start the localhost 127.0.0.1:8765 MCP server on launch
        McpServerService.start(applicationContext)

        setContent {
            MaterialTheme(colorScheme = EdgeSpendColorScheme) {
                Surface {
                    val uiState by viewModel.uiState.collectAsState()
                    DashboardScreen(
                        uiState = uiState,
                        onToggleMcpServer = viewModel::toggleMcpServer,
                        onAddManualExpense = viewModel::addManualCashExpense,
                        onUpdateCategory = viewModel::updateTransactionCategory
                    )
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        viewModel.refreshPermissionStatus()
    }
}`
  }
];
