package solutions.maham.core.repository

import okhttp3.ResponseBody
import retrofit2.http.GET
import retrofit2.http.Query
import retrofit2.http.QueryMap
import retrofit2.http.Streaming
import solutions.maham.core.model.Payslip
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.ApiResult
import solutions.maham.core.network.apiCall
import solutions.maham.core.network.queryParams

/** The own payslips of a guard or a site supervisor. Every call throws [ApiException]. */
interface PayslipRepository {

    /** The salary record of [month] (1 to 12) of [year]; null when the month has none. */
    suspend fun payslip(month: Int, year: Int): Payslip?

    /**
     * The payslip as a PDF file. The server allows a company, a company role and a guard; a
     * site supervisor is refused (HTTP 406).
     *
     * @param subjectId whose payslip, see [solutions.maham.core.payroll.PayslipPeriods.subjectId].
     */
    suspend fun downloadPayslip(subjectId: String, month: Int, year: Int): ByteArray
}

internal interface PayslipService {

    /** Answers the caller's own record, or an empty object. */
    @GET("payroll")
    suspend fun payslip(@Query("month") month: Int, @Query("year") year: Int): ApiResult<Payslip>

    /** The PDF bytes. Not encrypted. */
    @Streaming
    @GET("payroll/download-salary-slip")
    suspend fun download(@QueryMap query: Map<String, String>): ResponseBody
}

class DefaultPayslipRepository(client: ApiClient) : PayslipRepository {

    private val service: PayslipService = client.create()

    override suspend fun payslip(month: Int, year: Int): Payslip? =
        apiCall { service.payslip(month, year) }.data.takeUnless { it.isEmpty }

    override suspend fun downloadPayslip(subjectId: String, month: Int, year: Int): ByteArray = apiCall {
        // Read inside the call, so that a connection lost halfway reads as no connection.
        service.download(
            queryParams {
                put("guardId", subjectId)
                put("month", month)
                put("year", year)
            },
        ).use { it.bytes() }
    }
}
