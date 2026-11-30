/// Thumbnail URLs that 404. Later loads use the original without requesting them again.
final Set<String> missingThumbnailUrls = <String>{};

/// Builds the sibling thumbnail URL for an uploaded image or video.
///
/// `chat/{id}/file.webp` becomes `chat/{id}/thumbnail/file.webp`.
/// Returns null when [url] is already a thumbnail, or is not an image or video.
String? thumbnailUrlFor(String url) {
  final trimmed = url.trim();
  if (trimmed.isEmpty || trimmed.startsWith('blob:') || trimmed.startsWith('file:')) return null;
  final uri = Uri.tryParse(trimmed);
  if (uri != null && (uri.scheme == 'http' || uri.scheme == 'https')) {
    final thumbPath = _thumbnailPath(uri.path);
    if (thumbPath == null) return null;
    return uri.replace(path: thumbPath).toString();
  }
  return _thumbnailPath(trimmed);
}

String? _thumbnailPath(String rawPath) {
  final noQuery = rawPath.split('?').first;
  if (noQuery.contains('/thumbnail/')) return null;
  if (!RegExp(r'\.(jpe?g|png|gif|webp|bmp|heic|mp4|webm|mov|mkv|avi)$', caseSensitive: false).hasMatch(noQuery)) {
    return null;
  }
  final leadingSlash = noQuery.startsWith('/');
  final parts = noQuery.split('/').where((part) => part.isNotEmpty).toList();
  if (parts.isEmpty) return null;
  final file = parts.removeLast();
  final dot = file.lastIndexOf('.');
  final base = dot > 0 ? file.substring(0, dot) : file;
  parts
    ..add('thumbnail')
    ..add('$base.webp');
  final joined = parts.join('/');
  return leadingSlash ? '/$joined' : joined;
}
