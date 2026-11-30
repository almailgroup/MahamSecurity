/// Arguments passed when launching the change-credential flow.
///
/// [credentialType]: 1 = Mobile, 2 = Email
class ChangeCredentialArgs {
  const ChangeCredentialArgs({required this.credentialType});

  /// 1 = Mobile, 2 = Email
  final int credentialType;

  bool get isMobile => credentialType == 1;
}
