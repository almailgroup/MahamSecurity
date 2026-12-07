package solutions.maham.core.export

/** Where a picture the app draws itself, such as a site's QR code, is saved for the user to keep. */
interface PictureFileStore {

    /**
     * Saves the PNG [bytes] under [fileName] beside the exported lists, then opens it in the
     * phone's viewer. Returns false when it was saved but nothing on the phone could show it.
     * Throws [java.io.IOException] when the file cannot be written.
     */
    suspend fun savePng(bytes: ByteArray, fileName: String): Boolean
}
