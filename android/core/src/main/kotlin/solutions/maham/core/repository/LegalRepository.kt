package solutions.maham.core.repository

import solutions.maham.core.model.LegalDocument
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.model.LegalTranslations
import solutions.maham.core.network.ApiClient
import solutions.maham.core.network.ApiException
import solutions.maham.core.network.CmsService
import solutions.maham.core.network.LegalPageBody
import solutions.maham.core.network.apiCall

interface LegalRepository {

    /**
     * A legal page of the caller's company in one language (`en`, `ar`, `hi` or `ur`). A
     * company role without `company_cms_page_view` is refused with HTTP 406.
     *
     * @throws ApiException on failure.
     */
    suspend fun document(type: LegalDocumentType, languageCode: String): LegalDocument

    /**
     * A legal page in every language at once, for the editor.
     *
     * @throws ApiException on failure.
     */
    suspend fun translations(type: LegalDocumentType): LegalTranslations

    /**
     * Replaces the page in the four languages at once: [descriptions] holds the HTML of each by
     * language code (`en`, `ar`, `hi`, `ur`). The server takes it from the company, and from a
     * company role with `company_cms_page_view` and `company_cms_update` (HTTP 406 otherwise);
     * it refuses a language without anything to read or with more than 5,000 characters of
     * text (HTTP 422, with the texts by field).
     *
     * @throws ApiException on failure.
     */
    suspend fun save(type: LegalDocumentType, descriptions: Map<String, String>)
}

class DefaultLegalRepository(client: ApiClient) : LegalRepository {

    private val service: CmsService = client.create()

    override suspend fun document(type: LegalDocumentType, languageCode: String): LegalDocument =
        apiCall { service.page(type.value, languageCode) }.data

    override suspend fun translations(type: LegalDocumentType): LegalTranslations =
        apiCall { service.translations(type.value) }.data

    override suspend fun save(type: LegalDocumentType, descriptions: Map<String, String>) {
        apiCall { service.save(LegalPageBody(type.value, descriptions)) }
    }
}
