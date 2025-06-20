import 'dart:ui';

sealed class PayslipsDetailsEvent {
  const PayslipsDetailsEvent();
}

class GetOneSalaryEvent extends PayslipsDetailsEvent {
  const GetOneSalaryEvent();
}

class DownloadPaySlipDetailEvent extends PayslipsDetailsEvent {
  final VoidCallback onTapSuccess;
  final VoidCallback onTapFailed;

  const DownloadPaySlipDetailEvent({required this.onTapSuccess, required this.onTapFailed});
}
