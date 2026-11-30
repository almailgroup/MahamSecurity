import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:open_file/open_file.dart';
import 'package:path_provider/path_provider.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/logic/payslips_details_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/widgets/widgets.dart';

base class PayslipsDetailsBloc extends BaseBloc<PayslipsDetailsEvent, PayslipsDetailsState> {
  PayslipsDetailsBloc({
    required UserRepository userRepository,
    this.args,
    required LocalStorageService localStorageService,
    required AppEnvironment appEnvironment,
  }) : _userRepository = userRepository,
       _localStorageService = localStorageService,
       _appEnvironment = appEnvironment,
       super(PayslipsDetailsState(args: args)) {
    on<GetOneSalaryEvent>(getOneSalary);
    on<DownloadPaySlipDetailEvent>(transactionInvoice);
  }
  final UserRepository _userRepository;
  final LocalStorageService _localStorageService;
  final AppEnvironment _appEnvironment;
  final PaySlipsDetailsArgs? args;
  final Dio _dio = Dio();

  Future<void> getOneSalary(GetOneSalaryEvent event, Emitter<PayslipsDetailsState> emit) async {
    emit(state.copyWith(isLoading: true));
    try {
      final salaryData = await processRequest(
        () => _userRepository.getOneSalary(guardId: args?.guardId, year: args?.year, month: args?.month),
      );

      /*MonthlyPayrollSummaryData? payrollSummary;
      try {
        payrollSummary = await _userRepository.monthlyPayrollSummary(
          guardId: args?.guardId,
          year: args?.year,
          month: args?.month,
        );
      } catch (error, stackTrace) {
        handleError(error, stackTrace);
      }*/

      emit(
        state.copyWith(
          slipsDetailsData: salaryData,
          // payrollSummary: payrollSummary,
          isLoading: false,
        ),
      );
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      emit(state.copyWith(isLoading: false));
    }
  }

  Future<void> transactionInvoice(DownloadPaySlipDetailEvent event, Emitter<PayslipsDetailsState> emit) async {
    emit(state.copyWith(isDownloading: true));
    try {
      String? token = _localStorageService.sessionToken;
      final url = '${_appEnvironment.apiBaseUrl}/payroll/download-salary-slip';

      final response = await _dio.get<List<int>>(
        url,
        options: Options(
          headers: {'Authorization': 'Bearer $token', 'env': 'test', 'Content-Type': 'application/json'},
          responseType: ResponseType.bytes,
        ),
        queryParameters: {'guardId': state.args?.guardId, 'month': args?.month, 'year': args?.year},
      );
      var directory = Platform.isAndroid
          ? Directory('/storage/emulated/0/Download/Security-Saas')
          : await getApplicationDocumentsDirectory();

      if (!await directory.exists()) {
        await directory.create(recursive: true);
      }

      final filePath = '${directory.path}/transaction_invoice_${DateTime.now().millisecondsSinceEpoch}.pdf';
      final file = File(filePath);

      await file.writeAsBytes(response.data as List<int>, flush: true);
      emit(state.copyWith(isDownloading: response.statusCode == 200 ? false : true));
      event.onTapSuccess.call();
      await OpenFile.open(filePath);
    } catch (e) {
      event.onTapFailed.call();
      emit(state.copyWith(isDownloading: false));
      rethrow;
    }
  }
}
