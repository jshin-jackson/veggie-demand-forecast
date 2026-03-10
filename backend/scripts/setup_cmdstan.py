"""
CmdStan 설치 및 Prophet 연결 스크립트.

pip install -r requirements.txt 이후 한 번만 실행:
  python scripts/setup_cmdstan.py
"""
import os
import sys
from pathlib import Path


def main():
    # Prophet의 stan_model 디렉터리 위치 확인
    try:
        import prophet
    except ImportError:
        print("오류: prophet이 설치되지 않았습니다. 먼저 pip install -r requirements.txt 를 실행하세요.")
        sys.exit(1)

    prophet_stan_dir = Path(prophet.__file__).parent / "stan_model"
    target_link = prophet_stan_dir / "cmdstan-2.33.1"

    # CmdStan 설치 확인 및 설치
    import cmdstanpy

    try:
        installed_path = Path(cmdstanpy.cmdstan_path())
        print(f"기존 CmdStan 발견: {installed_path}")
    except ValueError:
        print("CmdStan이 없습니다. 설치 중 (수 분 소요)...")
        cmdstanpy.install_cmdstan()
        installed_path = Path(cmdstanpy.cmdstan_path())
        print(f"CmdStan 설치 완료: {installed_path}")

    # Prophet이 기대하는 경로에 심볼릭 링크 생성
    if target_link.exists() or target_link.is_symlink():
        target_link.unlink() if target_link.is_symlink() else None
        if target_link.is_symlink():
            target_link.unlink()
        elif target_link.is_dir():
            import shutil
            shutil.rmtree(target_link)

    target_link.symlink_to(installed_path)
    print(f"심볼릭 링크 생성: {target_link} → {installed_path}")

    # 실제 작동 확인
    print("Prophet 로드 테스트 중...")
    try:
        from prophet import Prophet
        m = Prophet()
        print("Prophet 초기화 성공!")
    except Exception as e:
        print(f"오류: {e}")
        sys.exit(1)

    print("\n완료! 이제 서버를 실행할 수 있습니다:")
    print("  uvicorn app.main:app --reload --port 8000")


if __name__ == "__main__":
    main()
