class GoogleAuthEvent {
  const GoogleAuthEvent();
}

class GoogleAuthEnableRequestSubmitted extends GoogleAuthEvent {
  const GoogleAuthEnableRequestSubmitted({required this.verificationCode});

  final String verificationCode;
}

class GoogleAuthDisableRequestSubmitted extends GoogleAuthEvent {
  const GoogleAuthDisableRequestSubmitted({required this.verificationCode});

  final String verificationCode;
}

class GoogleAuthRegenerateRequestSubmitted extends GoogleAuthEvent {
  const GoogleAuthRegenerateRequestSubmitted();
}
