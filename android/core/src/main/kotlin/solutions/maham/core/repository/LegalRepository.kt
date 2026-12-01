package solutions.maham.core.repository

import solutions.maham.core.model.LegalDocument
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.CmsService
import solutions.maham.core.network.apiCall

interface LegalRepository {

    /**
     * A legal page of the caller's company in one language (`en`, `ar`, `hi` or `ur`). A
     * company role without `company_cms_page_view` is refused with HTTP 406.
     *
     * @throws ApiException on failure.
     */
    suspend fun document(type: LegalDocumentType, languageCode: String): LegalDocument
}

class DefaultLegalRepository(client: ApiClient) : LegalRepository {

    private val service: CmsService = client.create()

    override suspend fun document(type: LegalDocumentType, languageCode: String): LegalDocument =
        apiCall { service.page(type.value, languageCode) }.data
}
