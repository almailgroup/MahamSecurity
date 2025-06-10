import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';

base class PayrollListBloc extends PaginationListBloc<PayrollResponseData> {
  PayrollListBloc(super.initialState, {required this.userRepository, required this.loadingHandler});
  final UserRepository userRepository;
  final LoadingHandler loadingHandler;


  @override
  Future<List<PayrollResponseData>> fetchListData(int page) async {
    return await userRepository.getCompanyPayrollList(page: page);
  }
}
