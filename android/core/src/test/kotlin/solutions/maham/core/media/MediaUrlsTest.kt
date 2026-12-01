package solutions.maham.core.media

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MediaUrlsTest {

    private val urls = MediaUrls(bucket = "example-bucket", region = "me-south-1")

    @Test
    fun `a stored path is loaded from the bucket of the environment`() {
        assertEquals(
            "https://example-bucket.s3.me-south-1.amazonaws.com/profile/ramesh.jpg",
            urls.url("profile/ramesh.jpg"),
        )
    }

    @Test
    fun `no path means no picture`() {
        assertNull(urls.url(null))
        assertNull(urls.url(""))
        assertNull(urls.url("  "))
    }
}
