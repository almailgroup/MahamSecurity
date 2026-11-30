import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'guard_details_state.dart';

class GuardDetailsCubit extends Cubit<GuardDetailsState> {
  final GuardRepository _guardRepository;
  final CompanyRepository _companyRepository;

  GuardDetailsCubit({
    required GuardRepository guardRepository,
    required CompanyRepository companyRepository,
  })  : _guardRepository = guardRepository,
        _companyRepository = companyRepository,
        super(GuardDetailsInitial());

  Future<void> fetchGuardDetails(String guardId) async {
    try {
      emit(GuardDetailsLoading());
      final response = await _guardRepository.getGuardOne(guardId: guardId);
      
      // Emit success state immediately to render guard details (including nationality) without delay
      emit(GuardDetailsSuccess(response));
      
      final siteId = response.effectiveSiteId;
      final existingSiteName = response.siteDetails?.name;
      
      if (siteId != null && existingSiteName == null) {
        try {
          final siteList = await _companyRepository.getSiteList(page: 0, limit: 0);
          final site = siteList.firstWhereOrNull((s) => s.id == siteId);
          if (site?.name != null) {
            emit(GuardDetailsSuccess(response, siteName: site?.name));
          }
        } catch (_) {
          // ignore error fetching sites
        }
      }
    } catch (e) {
      emit(GuardDetailsFailure(e.toString()));
    }
  }
}
