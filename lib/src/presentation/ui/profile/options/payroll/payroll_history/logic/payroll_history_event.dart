import 'package:flutter/foundation.dart';

@immutable
sealed class PayrollHistoryEvent {
  const PayrollHistoryEvent();
}
class FetchPayrollHistoryList extends PayrollHistoryEvent {
  const FetchPayrollHistoryList();
}

class LoadMorePayrollHistoryList extends PayrollHistoryEvent {
  const LoadMorePayrollHistoryList();
}

class RefreshPayrollHistoryList extends PayrollHistoryEvent {
  const RefreshPayrollHistoryList();
}






