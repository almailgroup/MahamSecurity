class SiteWithoutGuard {
  const SiteWithoutGuard({required this.siteManagementId, required this.siteName, required this.email});

  final String siteManagementId;
  final String siteName;
  final String email;

  factory SiteWithoutGuard.fromJson(Map<String, dynamic> json) {
    final id = json['siteManagementId'];
    return SiteWithoutGuard(
      siteManagementId: id == null ? '' : id.toString(),
      siteName: (json['siteName'] as String?)?.trim() ?? '',
      email: (json['email'] as String?)?.trim() ?? '',
    );
  }
}
